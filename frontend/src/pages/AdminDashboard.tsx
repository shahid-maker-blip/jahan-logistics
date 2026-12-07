import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Users, Package, Truck, CheckCircle2, LogOut, RefreshCw, Plus, ShieldCheck } from "lucide-react";
import "../index.css";

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
type Stats = { total_customers: number; active_customers: number; total_shipments: number; in_transit: number; delivered: number };
type Customer = { id: number; full_name: string; email: string; phone: string; company?: string | null; role: string; is_active: boolean; email_verified: boolean };

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ customer_id: "", tracking_number: "", carrier: "Jahan Logistics", service: "Express", origin: "", destination: "", estimated_delivery: "" });
  const [notice, setNotice] = useState("");
  const token = localStorage.getItem("jahan_access_token");

  const request = useCallback(async (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${token}`);
    if (init.body) headers.set("Content-Type", "application/json");
    const response = await fetch(`${API}${path}`, { ...init, headers });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.detail || "Request failed");
    return body;
  }, [token]);

  const load = useCallback(async () => {
    if (!token) { navigate("/login"); return; }
    setLoading(true); setError("");
    try {
      const [summary, list] = await Promise.all([request("/admin/dashboard"), request("/admin/customers")]);
      setStats(summary); setCustomers(list);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Unable to load admin dashboard";
      setError(message);
      if (message.toLowerCase().includes("administrator")) navigate("/dashboard");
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
      await request(`/admin/shipments/${Number(form.customer_id)}`, { method: "POST", body: JSON.stringify({ tracking_number: form.tracking_number, carrier: form.carrier, service: form.service || null, origin: form.origin, destination: form.destination, estimated_delivery: form.estimated_delivery ? new Date(form.estimated_delivery).toISOString() : null }) });
      setNotice("Shipment created and assigned to the customer."); setForm({ customer_id: "", tracking_number: "", carrier: "Jahan Logistics", service: "Express", origin: "", destination: "", estimated_delivery: "" }); setShowCreate(false); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not create shipment"); }
  };

  if (loading) return <main className="portal-page"><p>Loading administration dashboard…</p></main>;
  return <main className="portal-page"><header className="portal-header"><Link to="/" className="portal-back"><ArrowLeft size={18}/> Jahan Logistics</Link><div style={{display:"flex",gap:10,alignItems:"center"}}><span style={{fontWeight:700,color:"#e96519"}}><ShieldCheck size={16} style={{verticalAlign:"middle"}}/> ADMIN</span><button className="logout-button" onClick={logout}><LogOut size={16}/> Log out</button></div></header>
    <section className="portal-welcome"><span className="section-tag">ADMINISTRATION</span><h1>Admin dashboard</h1><p>Manage customer accounts and shipment operations.</p></section>
    {error && <div className="portal-notice" role="alert">{error}</div>}{notice && <div className="portal-notice" role="status">{notice}</div>}
    <section className="portal-stats"><article><Users/><span>Total customers</span><strong>{stats?.total_customers ?? 0}</strong></article><article><Package/><span>Total shipments</span><strong>{stats?.total_shipments ?? 0}</strong></article><article><Truck/><span>In transit</span><strong>{stats?.in_transit ?? 0}</strong></article><article><CheckCircle2/><span>Delivered</span><strong>{stats?.delivered ?? 0}</strong></article></section>
    <section className="portal-list"><div className="portal-list-heading"><div><span className="section-tag">OPERATIONS</span><h2>Customer accounts</h2></div><div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button className="logout-button" onClick={() => void load()}><RefreshCw size={15}/> Refresh</button><button className="primary-button" onClick={() => setShowCreate(v => !v)}><Plus size={16}/> Create shipment</button></div></div>
    {showCreate && <form onSubmit={createShipment} className="shipment-card" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(210px,1fr))",gap:12,marginBottom:20}}><label>Customer<select required value={form.customer_id} onChange={e=>setForm({...form,customer_id:e.target.value})}><option value="">Select customer</option>{customers.filter(c=>c.role==="customer").map(c=><option key={c.id} value={c.id}>{c.full_name} — {c.email}</option>)}</select></label><label>Tracking number<input required value={form.tracking_number} onChange={e=>setForm({...form,tracking_number:e.target.value})}/></label><label>Carrier<input required value={form.carrier} onChange={e=>setForm({...form,carrier:e.target.value})}/></label><label>Service<input value={form.service} onChange={e=>setForm({...form,service:e.target.value})}/></label><label>Origin<input required value={form.origin} onChange={e=>setForm({...form,origin:e.target.value})}/></label><label>Destination<input required value={form.destination} onChange={e=>setForm({...form,destination:e.target.value})}/></label><label>Estimated delivery<input type="datetime-local" value={form.estimated_delivery} onChange={e=>setForm({...form,estimated_delivery:e.target.value})}/></label><div style={{display:"flex",alignItems:"end",gap:8}}><button className="primary-button" type="submit">Save shipment</button><button className="logout-button" type="button" onClick={()=>setShowCreate(false)}>Cancel</button></div></form>}
    <div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",background:"white"}}><thead><tr>{["Customer","Email","Company","Role","Status","Action"].map(h=><th key={h} style={{textAlign:"left",padding:12,borderBottom:"1px solid #e5e7eb"}}>{h}</th>)}</tr></thead><tbody>{customers.map(c=><tr key={c.id}><td style={{padding:12,borderBottom:"1px solid #eee"}}>{c.full_name}</td><td style={{padding:12,borderBottom:"1px solid #eee"}}>{c.email}</td><td style={{padding:12,borderBottom:"1px solid #eee"}}>{c.company || "—"}</td><td style={{padding:12,borderBottom:"1px solid #eee"}}>{c.role}</td><td style={{padding:12,borderBottom:"1px solid #eee"}}>{c.is_active ? "Active" : "Disabled"}</td><td style={{padding:12,borderBottom:"1px solid #eee"}}>{c.role !== "admin" && <button className="logout-button" disabled={busyId===c.id} onClick={()=>void toggleCustomer(c)}>{c.is_active?"Disable":"Enable"}</button>}</td></tr>)}</tbody></table></div>
    </section>
  </main>;
}
