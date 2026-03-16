tolk 1.2

// ============================================================
// Account Abstraction Wallet Contract
//
// Two roles:
//   Owner (user address) — withdraw funds, update spending cap,
//     force-close channels, transfer. Cannot modify channels
//     already created/signed.
//   Bot (orchestrator) — identified by botAddress (for on-chain
//     messages) and botPubkey (for off-chain IOU signatures).
//     Can only create payment channels.
// ============================================================

// --- Storage ---

// Root cell: roles + seqno (fits in 1023 bits)
struct WalletStorage {
    owner: address
    botAddress: address
    botPubkey: uint256
    seqno: uint32
    spending: Cell<SpendingData>
}

// Ref cell: spending config + channels
struct SpendingData {
    spendingCap: coins
    spentAmount: coins
    periodStart: uint64
    periodDuration: uint32
    channels: map<uint32, cell>
    nextChannelId: uint32
}

fun WalletStorage.load(): WalletStorage {
    return WalletStorage.fromCell(contract.getData());
}

fun WalletStorage.save(self) {
    contract.setData(self.toCell());
}

// --- Payment Channel ---

struct PaymentChannel {
    agentAddress: address
    allocatedAmount: coins
    claimedAmount: coins
    nonce: uint32
    isOpen: bool
}

// --- Messages ---

struct(0x20000001) Transfer {
    queryId: uint64
    dest: address
    amount: coins
}

struct(0x20000005) UpdateCap {
    queryId: uint64
    newCap: coins
    newPeriodDuration: uint32
}

struct(0x20000006) ForceCloseChannel {
    queryId: uint64
    channelId: uint32
}

struct(0x20000007) Withdraw {
    queryId: uint64
    amount: coins
}

struct(0x20000002) CreateChannel {
    queryId: uint64
    agentAddress: address
    allocatedAmount: coins
}

struct(0x20000003) CloseChannel {
    queryId: uint64
    channelId: uint32
    amount: coins
    nonce: uint32
    signature: bits512
}

struct(0x20000004) TopUp {
    queryId: uint64
}

type WalletMessage = Transfer | CreateChannel | CloseChannel | TopUp | UpdateCap | ForceCloseChannel | Withdraw;

// --- Helpers ---

fun resetPeriodIfNeeded(sp: SpendingData): SpendingData {
    val now = blockchain.now();
    if (now >= sp.periodStart + sp.periodDuration) {
        var s = sp;
        s.periodStart = now;
        s.spentAmount = 0;
        return s;
    }
    return sp;
}

fun requireOwner(sender: address, storage: WalletStorage) {
    assert(sender == storage.owner) throw 401;
}

fun requireBot(sender: address, storage: WalletStorage) {
    assert(sender == storage.botAddress) throw 401;
}

// Rebuild storage with updated spending data
fun saveAll(storage: WalletStorage, sp: SpendingData) {
    var st = storage;
    st.spending = sp.toCell() as Cell<SpendingData>;
    st.save();
}

// --- Main Handler ---

fun onInternalMessage(in: InMessage) {
    val msg = lazy WalletMessage.fromSlice(in.body);
    var storage = lazy WalletStorage.load();
    var sp = lazy storage.spending.load();

    match (msg) {
        // ===== OWNER-ONLY =====

        Transfer => {
            requireOwner(in.senderAddress, storage);
            sp = resetPeriodIfNeeded(sp);
            assert((sp.spentAmount + msg.amount) <= sp.spendingCap) throw 402;

            sp.spentAmount += msg.amount;
            storage.seqno += 1;
            saveAll(storage, sp);

            val reply = createMessage({
                bounce: BounceMode.NoBounce,
                value: msg.amount,
                dest: msg.dest,
                body: createEmptyCell()
            });
            reply.send(SEND_MODE_REGULAR);
        }

        UpdateCap => {
            requireOwner(in.senderAddress, storage);
            sp.spendingCap = msg.newCap;
            sp.periodDuration = msg.newPeriodDuration;
            storage.seqno += 1;
            saveAll(storage, sp);
        }

        ForceCloseChannel => {
            requireOwner(in.senderAddress, storage);
            val channelCell = sp.channels.mustGet(msg.channelId, 404);
            var channel = PaymentChannel.fromCell(channelCell);
            assert(channel.isOpen) throw 403;

            channel.isOpen = false;
            val unspent = channel.allocatedAmount - channel.claimedAmount;
            if (sp.spentAmount >= unspent) {
                sp.spentAmount -= unspent;
            }

            sp.channels.set(msg.channelId, channel.toCell());
            storage.seqno += 1;
            saveAll(storage, sp);
        }

        Withdraw => {
            requireOwner(in.senderAddress, storage);
            val currentBalance = contract.getOriginalBalance();
            var withdrawAmount = msg.amount;
            if (withdrawAmount == 0) {
                withdrawAmount = currentBalance - ton("0.01");
            }
            assert(withdrawAmount > 0) throw 402;
            assert(withdrawAmount <= currentBalance) throw 402;

            storage.seqno += 1;
            saveAll(storage, sp);

            val reply = createMessage({
                bounce: BounceMode.NoBounce,
                value: withdrawAmount,
                dest: storage.owner,
                body: createEmptyCell()
            });
            reply.send(SEND_MODE_REGULAR);
        }

        // ===== BOT-ONLY =====

        CreateChannel => {
            requireBot(in.senderAddress, storage);
            sp = resetPeriodIfNeeded(sp);
            assert((sp.spentAmount + msg.allocatedAmount) <= sp.spendingCap) throw 402;

            val channel = PaymentChannel {
                agentAddress: msg.agentAddress,
                allocatedAmount: msg.allocatedAmount,
                claimedAmount: 0,
                nonce: 0,
                isOpen: true
            };

            val channelId = sp.nextChannelId;
            sp.channels.set(channelId, channel.toCell());
            sp.nextChannelId += 1;
            sp.spentAmount += msg.allocatedAmount;
            storage.seqno += 1;
            saveAll(storage, sp);
        }

        // ===== AGENT =====

        CloseChannel => {
            val channelCell = sp.channels.mustGet(msg.channelId, 404);
            var channel = PaymentChannel.fromCell(channelCell);

            assert(in.senderAddress == channel.agentAddress) throw 401;
            assert(channel.isOpen) throw 403;
            assert(msg.nonce > channel.nonce) throw 405;
            assert(msg.amount <= channel.allocatedAmount) throw 406;
            assert(msg.amount >= channel.claimedAmount) throw 407;

            val dataHash = beginCell()
                .storeUint(msg.channelId, 32)
                .storeCoins(msg.amount)
                .storeUint(msg.nonce, 32)
                .endCell()
                .hash();

            assert(isSignatureValid(dataHash, msg.signature as slice, storage.botPubkey)) throw 408;

            val paymentDelta = msg.amount - channel.claimedAmount;
            channel.claimedAmount = msg.amount;
            channel.nonce = msg.nonce;

            if (msg.amount == channel.allocatedAmount) {
                channel.isOpen = false;
            }

            sp.channels.set(msg.channelId, channel.toCell());
            storage.seqno += 1;
            saveAll(storage, sp);

            if (paymentDelta > 0) {
                val payment = createMessage({
                    bounce: BounceMode.NoBounce,
                    value: paymentDelta,
                    dest: channel.agentAddress,
                    body: createEmptyCell()
                });
                payment.send(SEND_MODE_REGULAR);
            }
        }

        // ===== ANYONE =====

        TopUp => {
            storage.seqno += 1;
            saveAll(storage, sp);
        }

        else => {
            assert(in.body.isEmpty()) throw 0xFFFF;
        }
    }
}

fun onBouncedMessage(in: InMessageBounced) {
}

// --- Getters ---

get fun balance(): int {
    return contract.getOriginalBalance();
}

get fun seqno(): int {
    val storage = lazy WalletStorage.load();
    return storage.seqno;
}

get fun owner(): address {
    val storage = lazy WalletStorage.load();
    return storage.owner;
}

get fun botAddress(): address {
    val storage = lazy WalletStorage.load();
    return storage.botAddress;
}

get fun spendingInfo(): (int, int, int, int) {
    val storage = lazy WalletStorage.load();
    val sp = storage.spending.load();
    return (sp.spendingCap, sp.spentAmount, sp.periodStart, sp.periodDuration);
}

get fun getChannel(channelId: int): cell {
    val storage = lazy WalletStorage.load();
    val sp = storage.spending.load();
    return sp.channels.mustGet(channelId, 404);
}

get fun nextChannelId(): int {
    val storage = lazy WalletStorage.load();
    val sp = storage.spending.load();
    return sp.nextChannelId;
}
