import { requireOwner } from "@/server/auth";
import { listDiscounts } from "@/server/admin";
import { currency } from "@/server/site";
import { DiscountActions, NewDiscount } from "@/components/admin/panel/Discounts";
import { Day } from "@/components/admin/panel/common";
import { Empty, PageHead } from "@/components/admin/panel/icons";

export const metadata = { title: "Discounts" };
export default async function Discounts() {
  await requireOwner();
  const list = await listDiscounts();
  return (
    <>
      <PageHead icon="discounts" title="Discounts" sub="Codes your customers type at checkout." />
      <NewDiscount currency={currency()} />
      <div className="a-card a-scroll">
        {list.length ? (
          <table className="a-table">
            <thead><tr><th>Code</th><th>Gives</th><th>Used</th><th>Last day</th><th>Status</th><th /></tr></thead>
            <tbody>
              {list.map((d) => (
                <tr key={d.id}>
                  <td><strong>{d.code}</strong></td>
                  <td>{d.off}{d.min && <small>on orders over {d.min}</small>}</td>
                  <td>{d.used}</td>
                  <td>{d.expires ? <Day iso={d.expires} /> : "No end"}</td>
                  <td><span className="a-tag">{d.over ? "Finished" : d.active ? "On" : "Off"}</span></td>
                  <td><DiscountActions id={d.id} code={d.code} active={d.active} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty icon="discounts">No codes yet.</Empty>}
      </div>
    </>
  );
}
