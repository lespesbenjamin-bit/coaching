import '@fontsource-variable/inter';
import './admin.css';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="coach-admin">{children}</div>;
}
