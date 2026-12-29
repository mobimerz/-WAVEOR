import { AuthForms } from "@/components/shop/Pieces";

export const metadata = { title: "Reset password", robots: { index: false } };
export default async function Reset({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <div className="wrap" style={{ paddingBlock: 48 }}><AuthForms google={false} reset={token} /></div>;
}
