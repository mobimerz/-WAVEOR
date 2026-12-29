import "./admin.css";

export const metadata = { title: { default: "Manage site", template: "%s | ØWAVEOR admin" }, robots: { index: false, follow: false } };
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="admin">{children}</div>;
}
