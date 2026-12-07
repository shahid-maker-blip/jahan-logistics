import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Package, Truck, CheckCircle2, LogOut, ArrowLeft } from 'lucide-react';
import '../index.css';
const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
type Event = {status:string;location?:string;description?:string;event_time?:string;source:string};
type Shipment = {id:number;tracking_number:string;carrier:string;service?:string;origin:string;destination:string;status:string;estimated_delivery?:string;created_at?:string;events:Event[]};
type Dashboard = {customer:{full_name:string;email:string;email_verified:boolean};total_shipments:number;in_transit:number;delivered:number;shipments:Shipment[]};
export default function CustomerDashboard(){
 const [data,setData]=useState<Dashboard|null>(null); const [error,setError]=useState(''); const [busy,setBusy]=useState(true); const navigate=useNavigate();
 useEffect(()=>{const token=localStorage.getItem('jahan_access_token'); if(!token){navigate('/login');return;} fetch(`${API}/customer/dashboard`,{headers:{Authorization:`Bearer ${token}`}}).then(async r=>{const j=await r.json();if(!r.ok)throw new Error(j.detail||'Unable to load dashboard');return j}).then(setData).catch(e=>setError(e.message)).finally(()=>setBusy(false));},[navigate]);
 const logout=()=>{localStorage.removeItem('jahan_access_token');navigate('/');};
 if(busy)return <main className="portal-page"><p>Loading your dashboard…</p></main>;
 if(error)return <main className="portal-page"><p className="portal-error">{error}</p><Link to="/login">Return to login</Link></main>;
 return <main className="portal-page"><header className="portal-header"><Link to="/" className="portal-back"><ArrowLeft size={18}/> Jahan Logistics</Link><button className="logout-button" onClick={logout}><LogOut size={16}/> Log out</button></header>
 <section className="portal-welcome"><span className="section-tag">CUSTOMER PORTAL</span><h1>Welcome, {data?.customer.full_name}</h1><p>Manage your shipments and follow their progress.</p>{!data?.customer.email_verified&&<div className="portal-notice">Your email is not verified yet. Ask for a verification link from the account verification page.</div>}</section>
 <section className="portal-stats"><article><Package/><span>Total shipments</span><strong>{data?.total_shipments}</strong></article><article><Truck/><span>In transit</span><strong>{data?.in_transit}</strong></article><article><CheckCircle2/><span>Delivered</span><strong>{data?.delivered}</strong></article></section>
 <section className="portal-list"><div className="portal-list-heading"><div><span className="section-tag">SHIPMENT HISTORY</span><h2>Your shipments</h2></div><Link to="/#tracking" className="primary-button">Track a shipment</Link></div>
 {!data?.shipments.length?<div className="portal-empty"><Package size={34}/><h3>No shipments yet</h3><p>Your shipment history will appear here once Jahan Logistics creates a shipment for your account.</p></div>:data.shipments.map(s=><article className="shipment-card" key={s.id}><div className="shipment-card-top"><strong>{s.tracking_number}</strong><span className="shipment-status">{s.status}</span></div><div className="shipment-route"><div><small>ORIGIN</small><strong>{s.origin}</strong></div><Truck/><div><small>DESTINATION</small><strong>{s.destination}</strong></div></div><p className="shipment-meta">{s.carrier}{s.service?` · ${s.service}`:''}{s.estimated_delivery?` · Estimated ${new Date(s.estimated_delivery).toLocaleDateString()}`:''}</p><div className="shipment-timeline">{s.events.map((e,i)=><div className="shipment-event" key={i}><span className="timeline-dot"/><div><strong>{e.status}</strong><p>{e.location||'Location update'}{e.description?` — ${e.description}`:''}</p><small>{e.event_time?new Date(e.event_time).toLocaleString():''}</small></div></div>)}</div></article>)}</section></main>
}
