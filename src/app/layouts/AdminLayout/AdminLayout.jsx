import { AdminSidebar, AdminTopBar } from "../../components";
import { ChatbotWidget } from "../../components/chatbot";


export default function AdminLayout({ children }) {
  return (
    <div className="flex h-screen bg-gray-50">
      <AdminSidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <AdminTopBar />
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
      <ChatbotWidget />
    </div>
  );
}