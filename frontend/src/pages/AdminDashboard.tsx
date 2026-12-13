import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Users, Package, Truck, CheckCircle2, LogOut, RefreshCw, Plus, ShieldCheck, Trash2, KeyRound, Mail } from "lucide-react";
import "../index.css";
import { API_URL as API } from "../api";

type Stats = { total_customers: number; active_customers: number; total_shipments: number; in_transit: number; delivered: number };
type Customer = { id: number; full_name: string; email: string; phone: string; company?: string | null; role: string; is_active: boolean; email_verified: boolean };
type ShipmentRow = { id: number; tracking_number: string; status: string; origin: string; destination: string; carrier: string; service?: string | null; customer_name: string; customer_email: string; customer_phone?: string; registered: boolean; updated_at?: string | null };
type Enquiry = { id: number; kind: string; name: string; email: string; phone?: string | null; freight_type?: string | null; origin?: string | null; destination?: string | null; message?: string | null; email_sent: boolean; created_at?: string | null };
type Tab = "customers" | "shipments" | "enquiries";

const STATUSES = ["Picked up", "In Transit", "Arrived at hub", "Customs clearance", "Out for delivery", "Delivered", "On hold", "Exception"];
const emptyForm = { customer_id: "", customer_name: "", customer_phone: "", customer_email: "", tracking_number: "", carrier: "Jahan Logistics", service: "Express", origin: "", destination: "", estimated_delivery: "" };

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [shipments, setShipments] = useState<ShipmentRow[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [tab, setTab] = useState<Tab>("shipments");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [updates, setUpdates] = useState<Record<string, { status: string; location: string; description: string }>>({});
  const [notice, setNotice] = useState("");
  const token = localStorage.getItem("jahan_access_token");

  const request = useCallback(async (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${token}`);
    if (init.body) headers.set("Content-Type", "application/json");
    const response = await fetch(`${API}${path}`, { ...init, headers });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(typeof body.detail === "string" ? body.detail : "Request failed");
    return body;
  }, [token]);

  const load = useCallback(async () => {
    if (!token) { navigate("/login"); return; }
    setLoading(true); setError("");
    try {
      const [summary, list, ships, enq] = await Promise.all([
        request("/admin/dashboard"), request("/admin/customers"), request("/admin/shipments"), request("/admin/enquiries"),
      ]);
      setStats(summary); setCustomers(list); setShipments(ships); setEnquiries(enq);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Unable to load admin dashboard";
      setError(message);
      if (message.toLowerCase().includes("administrator")) navigate("/dashboard");
      if (message.toLowerCase().includes("token")) { localStorage.removeItem("jahan_access_token"); navigate("/login"); }
    } finally { setLoading(false); }
  }, [navigate, request, token]);

  useEffect(() => { void load(); }, [load]);

  const logout = () => { localStorage.removeItem("jahan_access_token"); localStorage.removeItem("jahan_role"); navigate("/login"); };

  const toggleCustomer = async (customer: Customer) => {
    setBusyId(customer.id); setNotice("");
    try { await request(`/admin/customers/${customer.id}/status`, { method: "PATCH", body: JSON.stringify({ is_active: !customer.is_active }) }); setNotice("Customer account updated."); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not update customer"); }
    finally { setBusyId(null); }
  };

  const createShipment = async (e: FormEvent) => {
    e.preventDefault(); setNotice(""); setError("");
    try {
      await request(`/admin/shipments`, { method: "POST", body: JSON.stringify({ customer_id: form.customer_id ? Number(form.customer_id) : null, customer_name: form.customer_name.trim() || null, customer_phone: form.customer_phone.trim() || null, customer_email: form.customer_email.trim() || null, tracking_number: form.tracking_number.trim().toUpperCase(), carrier: form.carrier, service: form.service || null, origin: form.origin, destination: form.destination, estimated_delivery: form.estimated_delivery ? new Date(form.estimated_delivery).toISOString() : null }) });
      setNotice(`Shipment ${form.tracking_number.trim().toUpperCase()} created. Share this tracking number with the customer.`); setForm(emptyForm); setShowCreate(false); setTab("shipments"); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not create shipment"); }
  };

  const updateFor = (tn: string) => updates[tn] || { status: "In Transit", location: "", description: "" };
  const addEvent = async (e: FormEvent, s: ShipmentRow) => {
    e.preventDefault(); setNotice(""); setError(""); setBusyId(s.id);
    const u = updateFor(s.tracking_number);
    try {
      await request(`/admin/shipments/${encodeURIComponent(s.tracking_number)}/events`, { method: "POST", body: JSON.stringify({ status: u.status, location: u.location || null, description: u.description || null }) });
      setNotice(`${s.tracking_number} updated to "${u.status}".`);
      setUpdates((prev) => { const next = { ...prev }; delete next[s.tracking_number]; return next; });
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not update shipment"); }
    finally { setBusyId(null); }
  };

  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const deleteShipment = async (s: ShipmentRow) => {
    setNotice(""); setError(""); setBusyId(s.id);
    try {
      await request(`/admin/shipments/${encodeURIComponent(s.tracking_number)}`, { method: "DELETE" });
      setNotice(`Shipment ${s.tracking_number} deleted.`);
      setConfirmDelete(null);
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not delete shipment"); }
    finally { setBusyId(null); }
  };

  const [emailTest, setEmailTest] = useState<string>("");
  const testEmail = async () => {
    setEmailTest("Sending test email…");
    try {
      const r = await request("/admin/test-email", { method: "POST" });
      setEmailTest(r.sent ? `✓ Test email sent to ${r.to}. Check that inbox (and Spam).` : `✗ Email failed (from ${r.from} to ${r.to}): ${r.error}`);
    } catch (e) { setEmailTest(e instanceof Error ? e.message : "Test failed"); }
  };

  if (loading && !stats) return <main className="portal-page"><p>Loading administration dashboard…</p></main>;

  return <main className="portal-page">
    <header className="portal-header"><Link to="/" className="portal-back"><ArrowLeft size={18}/> Jahan Logistics</Link><div style={{display:"flex",gap:10,alignItems:"center"}}><span style={{fontWeight:700,color:"#e96519"}}><ShieldCheck size={16} style={{verticalAlign:"middle"}}/> ADMIN</span><Link to="/change-password" className="logout-button" style={{textDecoration:"none"}}><KeyRound size={16}/> Change password</Link><button className="logout-button" onClick={logout}><LogOut size={16}/> Log out</button></div></header>
    <section className="portal-welcome"><span className="section-tag">ADMINISTRATION</span><h1>Admin dashboard</h1><p>Manage customers, shipments, tracking updates and website enquiries.</p></section>
    {error && <div className="portal-notice portal-welcome" role="alert">{error}</div>}{notice && <div className="form-status success portal-welcome" role="status">{notice}</div>}
    <section className="portal-stats" style={{gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))"}}><article><Users/><span>Total customers</span><strong>{stats?.total_customers ?? 0}</strong></article><article><Package/><span>Total shipments</span><strong>{stats?.total_shipments ?? 0}</strong></article><article><Truck/><span>In transit</span><strong>{stats?.in_transit ?? 0}</strong></article><article><CheckCircle2/><span>Delivered</span><strong>{stats?.delivered ?? 0}</strong></article></section>

    <nav className="admin-tabs">
      {(["shipments","customers","enquiries"] as Tab[]).map(t => <button key={t} className={tab===t?"active":""} onClick={()=>setTab(t)}>{t==="shipments"?`Shipments (${shipments.length})`:t==="customers"?`Customers (${customers.length})`:`Enquiries (${enquiries.length})`}</button>)}
      <span style={{flex:1}}/>
      <button onClick={() => void testEmail()}><Mail size={14} style={{verticalAlign:"middle"}}/> Test email</button>
      <button onClick={() => void load()}><RefreshCw size={14} style={{verticalAlign:"middle"}}/> Refresh</button>
      <button className="active" onClick={() => setShowCreate(v => !v)}><Plus size={14} style={{verticalAlign:"middle"}}/> Create shipment</button>
    </nav>

    {emailTest && <div className={`form-status ${emailTest.startsWith("✓") ? "success" : "error"} portal-welcome`} style={{wordBreak:"break-word"}}>{emailTest}</div>}
    <section className="portal-list" style={{marginTop:20}}>
      {showCreate && <form onSubmit={createShipment} className="shipment-card" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(210px,1fr))",gap:12,marginBottom:20}}>
        <label>Customer name *<input required={!form.customer_id} placeholder="Type the customer's name" value={form.customer_name} onChange={e=>setForm({...form,customer_name:e.target.value})}/></label>
        <label>Customer phone<input placeholder="Optional" value={form.customer_phone} onChange={e=>setForm({...form,customer_phone:e.target.value})}/></label>
        <label>Customer email<input type="email" placeholder="Optional" value={form.customer_email} onChange={e=>setForm({...form,customer_email:e.target.value})}/></label>
        <label>Registered account (optional)<select value={form.customer_id} onChange={e=>{const c=customers.find(x=>String(x.id)===e.target.value); setForm({...form,customer_id:e.target.value,customer_name:form.customer_name||c?.full_name||"",customer_email:form.customer_email||c?.email||"",customer_phone:form.customer_phone||c?.phone||""});}}><option value="">No account — walk-in customer</option>{customers.filter(c=>c.role==="customer").map(c=><option key={c.id} value={c.id}>{c.full_name} — {c.email}</option>)}</select></label>
        <label>Tracking number<input required placeholder="e.g. JL-100245" value={form.tracking_number} onChange={e=>setForm({...form,tracking_number:e.target.value})}/></label>
        <label>Carrier<input required value={form.carrier} onChange={e=>setForm({...form,carrier:e.target.value})}/></label>
        <label>Service<input value={form.service} onChange={e=>setForm({...form,service:e.target.value})}/></label>
        <label>Origin<input required value={form.origin} onChange={e=>setForm({...form,origin:e.target.value})}/></label>
        <label>Destination<input required value={form.destination} onChange={e=>setForm({...form,destination:e.target.value})}/></label>
        <label>Estimated delivery<input type="datetime-local" value={form.estimated_delivery} onChange={e=>setForm({...form,estimated_delivery:e.target.value})}/></label>
        <div style={{display:"flex",alignItems:"end",gap:8}}><button className="primary-button" type="submit">Save shipment</button><button className="logout-button" type="button" onClick={()=>setShowCreate(false)}>Cancel</button></div>
        <p style={{gridColumn:"1/-1",color:"#667085",margin:0,fontSize:13}}>The customer doesn't need an account. Anyone with the tracking number can track it on the homepage. If an email is entered, the shipment also appears in that person's dashboard if they ever sign up.</p>
      </form>}

      {tab === "shipments" && <div style={{overflowX:"auto"}}><table className="admin-table"><thead><tr><th>Tracking #</th><th>Customer</th><th>Route</th><th>Status</th><th>Add tracking update</th><th></th></tr></thead><tbody>
        {shipments.length===0 && <tr><td colSpan={6}>No shipments yet. Use “Create shipment”.</td></tr>}
        {shipments.map(s => { const u = updateFor(s.tracking_number); const set = (patch: Partial<typeof u>) => setUpdates(prev => ({...prev, [s.tracking_number]: {...u, ...patch}}));
          return <tr key={s.id}><td><strong>{s.tracking_number}</strong><br/><small>{s.carrier}{s.service?` · ${s.service}`:""}</small></td><td>{s.customer_name}<br/><small>{[s.customer_phone, s.customer_email].filter(Boolean).join(" · ") || (s.registered ? "" : "Walk-in customer")}</small></td><td>{s.origin} → {s.destination}</td><td><span className="shipment-status">{s.status}</span></td>
          <td><form className="admin-inline-form" onSubmit={e=>void addEvent(e,s)}><select value={u.status} onChange={e=>set({status:e.target.value})}>{STATUSES.map(x=><option key={x}>{x}</option>)}</select><input placeholder="Location" value={u.location} onChange={e=>set({location:e.target.value})}/><input placeholder="Note (optional)" value={u.description} onChange={e=>set({description:e.target.value})}/><button className="logout-button" disabled={busyId===s.id} type="submit">{busyId===s.id?"Saving…":"Update"}</button></form></td>
          <td className="admin-delete-cell">{confirmDelete===s.tracking_number
            ? <div className="admin-confirm"><span>Delete {s.tracking_number} and its history?</span><button className="danger-button" disabled={busyId===s.id} onClick={()=>void deleteShipment(s)}>{busyId===s.id?"Deleting…":"Yes, delete"}</button><button className="logout-button" onClick={()=>setConfirmDelete(null)}>Cancel</button></div>
            : <button className="icon-danger" title={`Delete ${s.tracking_number}`} aria-label={`Delete shipment ${s.tracking_number}`} onClick={()=>setConfirmDelete(s.tracking_number)}><Trash2 size={16}/></button>}</td></tr>; })}
      </tbody></table></div>}

      {tab === "customers" && <div style={{overflowX:"auto"}}><table className="admin-table"><thead><tr>{["Customer","Email","Phone","Company","Role","Verified","Status","Action"].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{customers.map(c=><tr key={c.id}><td>{c.full_name}</td><td>{c.email}</td><td>{c.phone}</td><td>{c.company || "—"}</td><td>{c.role}</td><td>{c.email_verified ? "Yes" : "No"}</td><td>{c.is_active ? "Active" : "Disabled"}</td><td>{c.role !== "admin" && <button className="logout-button" disabled={busyId===c.id} onClick={()=>void toggleCustomer(c)}>{c.is_active?"Disable":"Enable"}</button>}</td></tr>)}</tbody></table></div>}

      {tab === "enquiries" && <div style={{overflowX:"auto"}}><table className="admin-table"><thead><tr><th>Received</th><th>Type</th><th>From</th><th>Details</th><th>Emailed</th></tr></thead><tbody>
        {enquiries.length===0 && <tr><td colSpan={5}>No quote requests or messages yet.</td></tr>}
        {enquiries.map(q=><tr key={q.id}><td>{q.created_at ? new Date(q.created_at).toLocaleString() : ""}</td><td>{q.kind === "quote" ? "Quote" : "Contact"}</td><td>{q.name}<br/><a href={`mailto:${q.email}`}>{q.email}</a>{q.phone && <><br/><small>{q.phone}</small></>}</td><td>{q.kind==="quote" && <><strong>{q.freight_type}</strong>: {q.origin} → {q.destination}<br/></>}{q.message}</td><td>{q.email_sent ? "✓" : "✗"}</td></tr>)}
      </tbody></table></div>}
    </section>
  </main>;
}
