import { Outlet } from 'react-router-dom';
import Navbar from './Navbar.jsx';

export default function Layout() {
  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="app-main page-enter">
        <Outlet />
      </main>
    </div>
  );
}
