import { prisma } from "@/lib/db";
import { getCtx } from "@/lib/session";
export async function GET() {
  try {
    const ctx = await getCtx();
    const [institutions, customers] = await Promise.all([
      prisma.institution.findMany({ where: { companyId: ctx.companyId }, orderBy: { name: "asc" }, select: { id: true, name: true, city: true, address: true } }),
      prisma.customer.findMany({ where: { companyId: ctx.companyId }, orderBy: { name: "asc" } }),
    ]);
    const byCrm = new Map(customers.filter((c:any) => c.crmRef).map((c:any) => [c.crmRef, c]));
    const merged = institutions.map((i:any) => { const c:any = byCrm.get(i.id); return c ? { ...c, source: "CRM" } : { id: `crm:${i.id}`, crmRef: i.id, name: i.name, state: "Kerala", address: i.address, email: null, phone: null, source: "CRM" }; });
    return Response.json([...merged, ...customers.filter((c:any) => !c.crmRef).map((c:any)=>({...c,source:"Billing"}))]);
  } catch (e:any) { return Response.json({error:e.message || "Unable to load customers"},{status:401}); }
}
