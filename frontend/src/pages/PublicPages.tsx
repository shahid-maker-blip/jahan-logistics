import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { ApiError, QUOTE_FALLBACK_EMAIL, apiFetch } from "../api";
import {
  ArrowRight,
  ArrowUpRight,
  Menu,
  X,
  Truck,
  Plane,
  Ship,
  Warehouse,
  ShieldCheck,
  Globe2,
  Clock3,
  Mail,
  MapPin,
  PackageCheck,
} from "lucide-react";

const serviceItems = [
  {
    slug: "road-freight",
    title: "Road Freight",
    short: "Dependable road transportation for domestic and cross-border cargo.",
    description:
      "Move your goods with coordinated road transportation designed around your delivery requirements. From planned shipments to ongoing distribution, our team focuses on clear communication and dependable handling.",
    icon: Truck,
    scene: "s5",
    image: "/scenes/card-road.webp?v=3",
    points: ["Domestic cargo movement", "Cross-border transportation coordination", "Flexible shipment planning"],
  },
  {
    slug: "air-freight",
    title: "Air Freight",
    short: "Efficient air cargo solutions for urgent and time-sensitive shipments.",
    description:
      "When timing matters, air freight offers a fast connection between markets. We help coordinate air cargo requirements and keep communication clear throughout the shipping process.",
    icon: Plane,
    scene: "s4",
    image: "/scenes/card-air.webp?v=3",
    points: ["Time-sensitive cargo coordination", "International air cargo support", "Shipment planning and updates"],
  },
  {
    slug: "ocean-freight",
    title: "Ocean Freight",
    short: "Practical global shipping options for commercial cargo.",
    description:
      "Ocean freight is a practical choice for larger shipments and international trade. We help businesses coordinate sea cargo requirements with a focus on planning, communication and cost awareness.",
    icon: Ship,
    scene: "s2",
    image: "/scenes/card-ocean.webp?v=3",
    points: ["International sea cargo coordination", "Container shipment planning", "Support for commercial cargo movement"],
  },
  {
    slug: "warehousing",
    title: "Warehousing",
    short: "Organised storage and distribution support for your goods.",
    description:
      "Keep your supply chain organised with warehousing support built around careful handling, inventory visibility and efficient distribution planning.",
    icon: Warehouse,
    scene: "s3",
    image: "/scenes/card-warehouse.webp?v=3",
    points: ["Secure storage coordination", "Inventory and goods handling support", "Distribution planning"],
  },
];

function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="navbar">
      <Link viewTransition to="/" className="brand" onClick={closeMenu}>
        <img
          src="/logo.webp"
          alt="Jahan Logistics"
          className="brand-logo"
        />
      </Link>
      <button
        className="mobile-menu"
        onClick={() => setMenuOpen((open) => !open)}
        aria-label="Toggle navigation"
        aria-expanded={menuOpen}
      >
        {menuOpen ? <X size={25} /> : <Menu size={25} />}
      </button>
      <nav className={menuOpen ? "nav-links open" : "nav-links"}>
        <Link viewTransition to="/" onClick={closeMenu}>Home</Link>
        <Link viewTransition to="/about" onClick={closeMenu}>About Us</Link>
        <Link viewTransition to="/services" onClick={closeMenu}>Services</Link>
        <Link viewTransition to="/contact" onClick={closeMenu}>Contact</Link>
      </nav>
      <div className="nav-actions">
        <Link viewTransition to="/login" className="login-link">Log in</Link>
        <Link viewTransition to="/signup" className="signup-button">
          Get Started <ArrowUpRight size={16} />
        </Link>
      </div>
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="footer" id="footer">
      <div className="footer-main">
        <div className="footer-brand-section">
          <Link viewTransition to="/" className="footer-brand">
            <img src="/logo.webp" alt="Jahan Logistics" className="footer-logo" />
          </Link>
          <p>Connecting possibilities through logistics.</p>
        </div>
        <div className="footer-column">
          <h3>Quick Links</h3>
          <Link viewTransition to="/">Home</Link>
          <Link viewTransition to="/about">About Us</Link>
          <Link viewTransition to="/services">Our Services</Link>
          <Link viewTransition to="/contact">Contact</Link>
        </div>
        <div className="footer-column">
          <h3>Our Services</h3>
          {serviceItems.map((item) => <Link viewTransition key={item.slug} to={`/services/${item.slug}`}>{item.title}</Link>)}
        </div>
        <div className="footer-column">
          <h3>Get in Touch</h3>
          <a href="mailto:Aliraza@jahanlogistics.com.pk">Email Our Team</a>
          <Link viewTransition to="/contact">Request Information</Link>
          <Link viewTransition to="/contact">Business Enquiries</Link>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Jahan Logistics. All rights reserved.</span>
        <button type="button" className="back-to-top" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
          Back to top ↑
        </button>
      </div>
    </footer>
  );
}

function PageShell({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      {children}
      <SiteFooter />
    </>
  );
}

export function AboutPage() {
  return (
    <PageShell>
      <main className="public-page">
        <section className="public-hero about-page-hero" data-scene="s3,0.05,0.9">
          <div className="public-hero-copy">
            <span className="section-tag">ABOUT JAHAN LOGISTICS</span>
            <h1>Moving your world. <span>Connecting possibilities.</span></h1>
            <p>We aim to make logistics simpler through dependable transportation, thoughtful coordination and a customer-focused approach.</p>
            <Link viewTransition to="/contact" className="primary-button">Talk to our team <ArrowRight size={18} /></Link>
          </div>
        </section>
        <section className="public-content-section" data-scene="s1,0,0.98">
          <div className="public-section-heading">
            <span className="section-tag">WHO WE ARE</span>
            <h2>Logistics built around your business.</h2>
            <p>Every shipment has a destination and every business has its own priorities. Our approach is centred on understanding those needs, coordinating the right logistics support and keeping communication straightforward.</p>
          </div>
          <div className="public-feature-grid">
            <article><ShieldCheck /><h3>Dependable coordination</h3><p>Clear communication and careful planning at every stage of the process.</p></article>
            <article><Globe2 /><h3>Connected solutions</h3><p>Road, air and ocean freight options to support different shipping requirements.</p></article>
            <article><Clock3 /><h3>Customer focused</h3><p>Responsive support that keeps your requirements and timelines in view.</p></article>
          </div>
        </section>
        <section className="public-cta" data-scene="s2,0,0.95">
          <div className="cta-panel">
          <div><span className="section-tag">LET'S WORK TOGETHER</span><h2>Have logistics requirements?</h2><p>Tell us what you need to move and our team can discuss the next step.</p></div>
          <Link viewTransition to="/contact" className="primary-button">Contact our team <ArrowRight size={18} /></Link>
          </div>
        </section>
      </main>
    </PageShell>
  );
}

export function ServicesPage() {
  return (
    <PageShell>
      <main className="public-page">
        <section className="public-page-heading" data-scene="s1,0,0.95">
          <div className="panel">
          <span className="section-tag">OUR SERVICES</span>
          <h1>Logistics solutions for <span>every journey.</span></h1>
          <p>Explore our transportation and logistics services. Select a service to learn more about how it can support your business.</p>
          </div>
        </section>
        <section className="public-service-grid" data-scene="s5|s4|s2|s3">
          {serviceItems.map((item) => {
            const Icon = item.icon;
            return (
              <article className="public-service-card" key={item.slug}>
                <img src={item.image} alt={item.title} loading="lazy" />
                <div className="public-service-card-content">
                  <span className="public-service-icon"><Icon size={25} /></span>
                  <h2>{item.title}</h2>
                  <p>{item.short}</p>
                  <Link viewTransition to={`/services/${item.slug}`} className="text-link">Explore service <ArrowRight size={17} /></Link>
                </div>
              </article>
            );
          })}
        </section>
      </main>
    </PageShell>
  );
}

export function ServiceDetailPage() {
  const { serviceSlug } = useParams();
  const service = serviceItems.find((item) => item.slug === serviceSlug);

  if (!service) {
    return (
      <PageShell>
        <main className="public-page public-not-found" data-scene="s1,0,0.5">
          <span className="section-tag">SERVICE NOT FOUND</span>
          <h1>We couldn't find that service.</h1>
          <Link viewTransition to="/services" className="primary-button">View all services <ArrowRight size={18} /></Link>
        </main>
      </PageShell>
    );
  }

  const Icon = service.icon;
  return (
    <PageShell>
      <main className="public-page">
        <section className="service-detail-hero" data-scene={`${service.scene},0,0.42`}>
          <div className="service-detail-copy">
            <span className="section-tag">JAHAN LOGISTICS SERVICES</span>
            <span className="public-service-icon"><Icon size={27} /></span>
            <h1>{service.title}</h1>
            <p>{service.description}</p>
            <Link viewTransition to="/contact" className="primary-button">Request information <ArrowRight size={18} /></Link>
          </div>
        </section>
        <section className="public-content-section service-detail-benefits" data-scene={`${service.scene},0.42,0.75`}>
          <div className="public-section-heading">
            <span className="section-tag">HOW WE CAN HELP</span>
            <h2>Support shaped around your shipment.</h2>
            <p>Discuss your requirements with our team so we can understand your cargo, destination and delivery priorities.</p>
          </div>
          <div className="service-benefit-list">
            {service.points.map((point) => <div key={point}><PackageCheck size={21} /><span>{point}</span></div>)}
          </div>
        </section>
        <section className="public-cta" data-scene={`${service.scene},0.75,1`}>
          <div className="cta-panel">
          <div><span className="section-tag">READY TO GET STARTED?</span><h2>Let's discuss your {service.title.toLowerCase()} needs.</h2><p>Our team is ready to hear about your shipment requirements.</p></div>
          <Link viewTransition to="/contact" className="primary-button">Contact our team <ArrowRight size={18} /></Link>
          </div>
        </section>
      </main>
    </PageShell>
  );
}

export function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<{ kind: "success" | "error"; text: string; mailto?: string } | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const website = String(new FormData(event.currentTarget).get("website") || "");
    setSending(true);
    setStatus(null);
    try {
      const result = await apiFetch<{ message: string }>("/enquiries/contact", {
        method: "POST",
        body: JSON.stringify({ name, email, message, website }),
      });
      setStatus({ kind: "success", text: result.message });
      setName(""); setEmail(""); setMessage("");
    } catch (error) {
      const code = error instanceof ApiError ? error.status : 0;
      if (code === 0 || code === 503) {
        const subject = encodeURIComponent(`Website enquiry from ${name}`);
        const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\n\n${message}`);
        setStatus({
          kind: "error",
          text: code === 0
            ? "We couldn't confirm your message reached us. Please try again, or email it to us directly."
            : (error instanceof Error ? error.message : "Could not send your message."),
          mailto: `mailto:${QUOTE_FALLBACK_EMAIL}?subject=${subject}&body=${body}`,
        });
      } else {
        setStatus({ kind: "error", text: error instanceof Error ? error.message : "Could not send your message." });
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <PageShell>
      <main className="public-page">
        <section className="public-page-heading contact-page-heading" data-scene="s5,0,0.45">
          <div className="panel">
          <span className="section-tag">LET'S CONNECT</span>
          <h1>Let's move your business <span>forward.</span></h1>
          <p>Share your logistics requirements with our team. We'll be glad to hear from you.</p>
          </div>
        </section>
        <section className="contact-page-layout" data-scene="s5,0.45,0.75" data-go={status?.kind === "success" ? "" : undefined}>
          <div className="contact-information">
            <h2>Get in touch</h2>
            <p>For shipment enquiries, service information or business discussions, contact our team.</p>
            <a href="mailto:Aliraza@jahanlogistics.com.pk" className="contact-info-card">
              <span><Mail size={21} /></span><div><small>EMAIL OUR TEAM</small><strong>Aliraza@jahanlogistics.com.pk</strong></div>
            </a>
            <div className="contact-info-card">
              <span><MapPin size={21} /></span><div><small>HOW WE CAN HELP</small><strong>Shipment and business enquiries</strong></div>
            </div>
          </div>
          <form className="contact-page-form" onSubmit={handleSubmit}>
            <h2>Send an enquiry</h2>
            <label htmlFor="contact-name">Your name</label>
            <input id="contact-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Enter your name" required />
            <label htmlFor="contact-email">Email address</label>
            <input id="contact-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required />
            <label htmlFor="contact-message">How can we help?</label>
            <textarea id="contact-message" value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Tell us about your shipment or enquiry" rows={5} required />
            <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hp-field" aria-hidden="true" />
            <button type="submit" className="primary-button" disabled={sending}>{sending ? "Sending..." : "Send enquiry"} <ArrowRight size={18} /></button>
            {status ? <p className={`form-status ${status.kind}`} role="status">{status.text}{status.mailto && <> <a href={status.mailto} className="form-status-link">Email us instead</a></>}</p> : <small>Our team will reply to your email address.</small>}
          </form>
        </section>
      </main>
    </PageShell>
  );
}
