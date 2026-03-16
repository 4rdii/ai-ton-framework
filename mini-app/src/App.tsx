import { Routes, Route } from 'react-router-dom';
import ConnectPage from './pages/ConnectPage';
import TaskPage from './pages/TaskPage';
import AgentSelectionPage from './pages/AgentSelectionPage';
import ApprovalPage from './pages/ApprovalPage';
import DashboardPage from './pages/DashboardPage';

function App() {
    return (
        <Routes>
            <Route path="/" element={<ConnectPage />} />
            <Route path="/task" element={<TaskPage />} />
            <Route path="/agents" element={<AgentSelectionPage />} />
            <Route path="/approve" element={<ApprovalPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
        </Routes>
    );
}

export default App;
