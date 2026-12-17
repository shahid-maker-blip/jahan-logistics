
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Menu,
  X,
  Package,
  Plane,
  Truck,
  Warehouse,
  Headset,
  MessageCircle,
  Send,
  Globe2,
  ShieldCheck,
  Clock3,
  UserRound,
  LogOut,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { Link } from "react-router-dom";

import "./index.css";
import { API_URL, ApiError, QUOTE_FALLBACK_EMAIL, apiFetch, wakeBackend } from "./api";

// ========================================
// JAHAN LOGISTICS - SERVICES
// ========================================

const services = [
  {
    icon: Truck,
    title: "Road Freight",
    slug: "road-freight",
    description:
      "Reliable road transportation for domestic and international cargo.",
  },
  {
    icon: Plane,
    title: "Air Freight",
    slug: "air-freight",
    description:
      "Fast and efficient air cargo solutions for time-sensitive shipments.",
  },
  {
    icon: Package,
    title: "Ocean Freight",
    slug: "ocean-freight",
    description:
      "Cost-effective global shipping solutions for your business.",
  },
  {
    icon: Warehouse,
    title: "Warehousing",
    slug: "warehousing",
    description:
      "Secure storage and efficient distribution of your goods.",
  },
];

// ========================================
// MAIN APPLICATION
// ========================================

type CustomerProfile = {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  company?: string | null;
  is_active: boolean;
};

type TrackingEvent = { status: string; location?: string | null; description?: string | null; event_time?: string | null };
type TrackingResult = {
  tracking_number: string; carrier: string; service?: string | null; origin: string; destination: string;
  status: string; estimated_delivery?: string | null; events: TrackingEvent[];
};

function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<{ role: "user" | "assistant"; content: string }[]>([
    { role: "assistant", content: "Hello! Welcome to Jahan Logistics. I can track a shipment, help with a quote or answer questions about our services. How can I help?" },
  ]);
  const [chatInput, setChatInput] = useState("");
  const [chatSending, setChatSending] = useState(false);
  const chatBodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatBodyRef.current?.scrollTo({ top: chatBodyRef.current.scrollHeight, behavior: "smooth" });
  }, [chatMessages, chatSending, chatOpen]);

  const sendChat = async (text: string) => {
    const content = text.trim();
    if (!content || chatSending) return;
    const history = [...chatMessages, { role: "user" as const, content }];
    setChatMessages(history);
    setChatInput("");
    setChatSending(true);
    try {
      const result = await apiFetch<{ reply: string }>("/assistant/chat", {
        method: "POST",
        // the greeting is UI-only; send the real conversation (last 10 turns)
        body: JSON.stringify({ messages: history.slice(1).slice(-10) }),
      });
      setChatMessages((prev) => [...prev, { role: "assistant", content: result.reply }]);
    } catch {
      setChatMessages((prev) => [...prev, {
        role: "assistant",
        content: `Sorry, I can't connect right now. Please try again in a moment, or email ${QUOTE_FALLBACK_EMAIL}.`,
      }]);
    } finally {
      setChatSending(false);
    }
  };
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingMessage, setTrackingMessage] = useState("");
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingResult, setTrackingResult] = useState<TrackingResult | null>(null);
  const [quoteStatus, setQuoteStatus] = useState<{ kind: "success" | "error"; text: string; mailto?: string } | null>(null);
  const [quoteSending, setQuoteSending] = useState(false);
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [heroSlide, setHeroSlide] = useState(0);

  const heroSlides = [
    {
      image: "https://images.unsplash.com/photo-1494412519320-aa613dfb7738?auto=format&fit=crop&w=1600&q=90",
      alt: "Cargo containers aboard a commercial freight vessel",
      title: "Logistics made simpler",
      subtitle: "Connecting businesses across every journey",
      tag: "GLOBAL FREIGHT NETWORK",
    },
    {
      image: "https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1600&q=90",
      alt: "Modern distribution warehouse with organized freight",
      title: "Every shipment matters",
      subtitle: "Coordinated support from pickup to delivery",
      tag: "SMARTER CARGO HANDLING",
    },
    {
      image: "https://images.unsplash.com/photo-1569154941061-e231b4725ef1?auto=format&fit=crop&w=1600&q=90",
      alt: "Commercial aircraft positioned at an airport apron",
      title: "Connecting every destination",
      subtitle: "Professional air cargo solutions for time-sensitive freight",
      tag: "AIR CARGO CONNECTIVITY",
    },
  ];

  // ======================================
  // LOAD SIGNED-IN CUSTOMER
  // ======================================

  useEffect(() => {
    wakeBackend();
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("jahan_access_token");

    if (!token) {
      setProfileLoading(false);
      return;
    }

    let cancelled = false;

    const loadCustomer = async () => {
      try {
        const response = await fetch(`${API_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (response.status === 401 || response.status === 403) {
          localStorage.removeItem("jahan_access_token");
          if (!cancelled) setCustomer(null);
          return;
        }

        if (!response.ok) {
          throw new Error("Unable to load customer profile.");
        }

        const profile: CustomerProfile = await response.json();
        if (!cancelled) setCustomer(profile);
      } catch (error) {
        console.error("Customer profile could not be loaded:", error);
      } finally {
        if (!cancelled) setProfileLoading(false);
      }
    };

    loadCustomer();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("jahan_access_token");
    setCustomer(null);
    window.location.href = "/";
  };

  // ======================================
  // TRACKING FORM
  // ======================================

  const handleTracking = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const number = trackingNumber.trim();
    setTrackingResult(null);
    if (!number) {
      setTrackingMessage("Please enter your tracking number.");
      return;
    }
    setTrackingLoading(true);
    setTrackingMessage("");
    // The free server can take up to a minute to wake up.
    const slowNotice = window.setTimeout(
      () => setTrackingMessage("Waking up the tracking server, this can take up to a minute..."),
      4000
    );
    try {
      const result = await apiFetch<TrackingResult>(`/tracking/${encodeURIComponent(number)}`);
      setTrackingResult(result);
      setTrackingMessage("");
    } catch (error) {
      setTrackingMessage(error instanceof Error ? error.message : "Unable to retrieve tracking details.");
    } finally {
      window.clearTimeout(slowNotice);
      setTrackingLoading(false);
    }
  };

  // NAVIGATION
  // ======================================

  const closeMenu = () => {
    setMenuOpen(false);
  };

  const handleQuoteRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const formData = new FormData(formElement);
    const value = (key: string) => String(formData.get(key) || "").trim();
    const payload = {
      name: value("name"),
      email: value("email"),
      phone: value("phone"),
      freight_type: value("freight"),
      origin: value("origin"),
      destination: value("destination"),
      details: value("details") || null,
      website: value("website"),
    };
    setQuoteSending(true);
    setQuoteStatus(null);
    try {
      const result = await apiFetch<{ message: string }>("/enquiries/quote", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setQuoteStatus({ kind: "success", text: result.message });
      formElement.reset();
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      if (status === 0 || status === 503) {
        // Backend unreachable or email failed: let the visitor send it from their mail app.
        const body = encodeURIComponent(
          [
            `Name: ${payload.name}`, `Email: ${payload.email}`, `Phone: ${payload.phone}`,
            `Origin: ${payload.origin}`, `Destination: ${payload.destination}`,
            `Freight type: ${payload.freight_type}`, `Shipment details: ${payload.details || "Not provided"}`,
          ].join("\n")
        );
        setQuoteStatus({
          kind: "error",
          text: status === 0
            ? "We couldn't confirm your request reached us. Please try again, or email it to us directly."
            : (error instanceof Error ? error.message : "Could not send your request."),
          mailto: `mailto:${QUOTE_FALLBACK_EMAIL}?subject=${encodeURIComponent("Jahan Logistics - Quote Request")}&body=${body}`,
        });
      } else {
        setQuoteStatus({ kind: "error", text: error instanceof Error ? error.message : "Could not send your request." });
      }
    } finally {
      setQuoteSending(false);
    }
  };

  return (
    <>
      {/* ==================================
          NAVIGATION BAR
      ================================== */}

      <header className="navbar">
        <Link to="/" className="brand">
          <img
            src="/jahan-logistics-logo-transparent.png"
            alt="Jahan Logistics"
            className="brand-logo"
          />
        </Link>

        <button
          className="mobile-menu"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle navigation"
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X size={25} /> : <Menu size={25} />}
        </button>

        <nav className={menuOpen ? "nav-links open" : "nav-links"}>
          <Link to="/" onClick={closeMenu}>
            Home
          </Link>

          <Link to="/about" onClick={closeMenu}>
            About Us
          </Link>

          <Link to="/services" onClick={closeMenu}>
            Services
          </Link>

          <Link to="/contact" onClick={closeMenu}>
            Contact
          </Link>
        </nav>

        <div className="nav-actions">
          {customer ? (
            <div className="customer-account">
              <a href={localStorage.getItem("jahan_role") === "admin" ? "/admin" : "/dashboard"} className="customer-name" title={customer.email}>
                <UserRound size={17} />
                {customer.full_name}
              </a>
              <button
                type="button"
                className="logout-button"
                onClick={handleLogout}
              >
                <LogOut size={16} />
                Log out
              </button>
            </div>
          ) : (
            <>
              <a href="/login" className="login-link">
                {profileLoading ? "..." : "Log in"}
              </a>

              <a href="/signup" className="signup-button">
                Get Started
                <ArrowUpRight size={16} />
              </a>
            </>
          )}
        </div>
      </header>

      <main>
        {/* ==================================
            HERO SECTION
        ================================== */}

        <section className="hero" id="home">
          <div className="hero-content">
            <div className="eyebrow">
              <Globe2 size={16} />
              YOUR PARTNER IN GLOBAL LOGISTICS
            </div>

            <h1>
              Moving your world.
              <span>Connecting possibilities.</span>
            </h1>

            <p className="hero-description">
              Reliable logistics solutions that connect businesses,
              simplify transportation and move your goods forward.
            </p>

            <div className="hero-buttons">
              <a href="#quote" className="primary-button">
                Request a Quote
                <ArrowRight size={18} />
              </a>

              <Link to="/services" className="secondary-button">
                Explore Services
              </Link>
            </div>

            <div className="hero-features">
              <span>
                <ShieldCheck size={17} />
                Reliable Solutions
              </span>

              <span>
                <Clock3 size={17} />
                Customer Support
              </span>

              <span>
                <Globe2 size={17} />
                Global Connectivity
              </span>
            </div>
          </div>

          <div className="hero-image" aria-label="Jahan Logistics service highlights">
            <img
              key={heroSlides[heroSlide].image}
              src={heroSlides[heroSlide].image}
              alt={heroSlides[heroSlide].alt}
            />
            <div className="hero-image-shade" />
            <div className="hero-image-topline">
              <span className="hero-live-dot" />
              {heroSlides[heroSlide].tag}
            </div>

            <div className="image-label" aria-live="polite">
              <span className="image-label-icon"><Package size={21} /></span>
              <span>
                <strong>{heroSlides[heroSlide].title}</strong>
                <small>{heroSlides[heroSlide].subtitle}</small>
              </span>
            </div>

            <div className="hero-slider-controls">
              <div className="hero-slider-dots" aria-label="Choose featured image">
                {heroSlides.map((slide, index) => (
                  <button
                    key={slide.title}
                    type="button"
                    className={heroSlide === index ? "hero-dot active" : "hero-dot"}
                    onClick={() => setHeroSlide(index)}
                    aria-label={`Show slide ${index + 1}`}
                    aria-pressed={heroSlide === index}
                  />
                ))}
              </div>
              <div className="hero-slider-arrows">
                <button type="button" onClick={() => setHeroSlide((heroSlide + heroSlides.length - 1) % heroSlides.length)} aria-label="Previous featured image"><ChevronLeft size={19} /></button>
                <button type="button" onClick={() => setHeroSlide((heroSlide + 1) % heroSlides.length)} aria-label="Next featured image"><ChevronRight size={19} /></button>
              </div>
            </div>
            <div className="hero-image-index"><strong>0{heroSlide + 1}</strong><span>/ 0{heroSlides.length}</span></div>
          </div>
        </section>

        {/* ==================================
            SHIPMENT TRACKING
        ================================== */}

        <section className="tracking-section" id="tracking">
          <div className="tracking-heading">
            <span className="section-tag">
              SHIPMENT TRACKING
            </span>

            <h2>Where is your shipment?</h2>

            <p>
              Enter your tracking number to check your shipment status.
            </p>
          </div>

          <form
            className="tracking-form"
            onSubmit={handleTracking}
          >
            <div className="tracking-input">
              <Package size={21} />

              <input
                type="text"
                placeholder="Enter your tracking number"
                value={trackingNumber}
                onChange={(event) =>
                  setTrackingNumber(event.target.value)
                }
                aria-label="Tracking number"
              />
            </div>

            <button type="submit" className="primary-button tracking-submit" disabled={trackingLoading}>
              {trackingLoading ? "Checking shipment..." : "Track Shipment"}
              {trackingLoading ? <span className="tracking-spinner" aria-hidden="true" /> : <ArrowRight size={18} />}
            </button>
          </form>

          {trackingMessage && (
            <p className="tracking-message" role="status">
              {trackingMessage}
            </p>
          )}

          {trackingResult && (
            <article className="shipment-card tracking-result" aria-live="polite">
              <div className="shipment-card-top">
                <strong>{trackingResult.tracking_number}</strong>
                <span className="shipment-status">{trackingResult.status}</span>
              </div>
              <div className="shipment-route">
                <div><small>ORIGIN</small><strong>{trackingResult.origin}</strong></div>
                <Truck />
                <div><small>DESTINATION</small><strong>{trackingResult.destination}</strong></div>
              </div>
              <p className="shipment-meta">
                {trackingResult.carrier}
                {trackingResult.service ? ` · ${trackingResult.service}` : ""}
                {trackingResult.estimated_delivery
                  ? ` · Estimated delivery ${new Date(trackingResult.estimated_delivery).toLocaleDateString()}`
                  : ""}
              </p>
              <div className="shipment-timeline">
                {[...trackingResult.events].reverse().map((item, index) => (
                  <div className="shipment-event" key={index}>
                    <span className="timeline-dot" />
                    <div>
                      <strong>{item.status}</strong>
                      <p>{item.location || "Location update"}{item.description ? ` — ${item.description}` : ""}</p>
                      <small>{item.event_time ? new Date(item.event_time).toLocaleString() : ""}</small>
                    </div>
                  </div>
                ))}
              </div>
            </article>
          )}
        </section>

        {/* ==================================
            SERVICES SECTION
        ================================== */}

        <section className="services-section" id="services">
          <div className="section-heading">
            <div>
              <span className="section-tag">
                WHAT WE OFFER
              </span>

              <h2>
                Logistics solutions for every journey.
              </h2>
            </div>

            <Link to="/contact" className="text-link">
              Discuss your requirements
              <ArrowUpRight size={17} />
            </Link>
          </div>

          <div className="services-grid">
            {services.map((service) => {
              const Icon = service.icon;

              return (
                <article
                  className="service-card"
                  key={service.title}
                >
                  <div className="service-icon">
                    <Icon size={27} />
                  </div>

                  <h3>{service.title}</h3>

                  <p>{service.description}</p>

                  <Link to={`/services/${service.slug}`}>
                    Learn more
                    <ArrowRight size={16} />
                  </Link>
                </article>
              );
            })}
          </div>
        </section>

        {/* ==================================
            REQUEST A QUOTE
        ================================== */}

        <section className="quote-section" id="quote">
          <div className="quote-intro">
            <span className="section-tag">REQUEST A QUOTE</span>
            <h2>Let's move your next shipment.</h2>
            <p>
              Share a few details about your shipment and our team can
              follow up with you about your requirements.
            </p>
            <div className="quote-points">
              <span>✓ Clear communication</span>
              <span>✓ Flexible freight solutions</span>
              <span>✓ Support from enquiry to delivery</span>
            </div>
          </div>

          <form className="quote-form" onSubmit={handleQuoteRequest}>
            <div className="quote-form-heading">
              <h3>Tell us what you need</h3>
              <p>Fields marked with * are required.</p>
            </div>
            <div className="quote-fields">
              <label>
                Full name *
                <input name="name" type="text" placeholder="Your name" autoComplete="name" required />
              </label>
              <label>
                Email address *
                <input name="email" type="email" placeholder="you@company.com" autoComplete="email" required />
              </label>
              <label>
                Phone number *
                <input name="phone" type="tel" placeholder="Your contact number" autoComplete="tel" required />
              </label>
              <label>
                Freight type *
                <select name="freight" defaultValue="" required>
                  <option value="" disabled>Select freight type</option>
                  <option>Road Freight</option>
                  <option>Air Freight</option>
                  <option>Ocean Freight</option>
                  <option>Warehousing</option>
                  <option>Not sure yet</option>
                </select>
              </label>
              <label>
                Origin *
                <input name="origin" type="text" placeholder="Pickup city or country" required />
              </label>
              <label>
                Destination *
                <input name="destination" type="text" placeholder="Delivery city or country" required />
              </label>
              <label className="quote-full-width">
                Shipment details
                <textarea name="details" rows={3} placeholder="Cargo type, approximate weight, dimensions or other details" />
              </label>
            </div>
            <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hp-field" aria-hidden="true" />
            <button type="submit" className="primary-button" disabled={quoteSending}>
              {quoteSending ? "Sending..." : "Send Quote Request"} <ArrowRight size={18} />
            </button>
            {quoteStatus ? (
              <p className={`form-status ${quoteStatus.kind}`} role="status">{quoteStatus.text}{quoteStatus.mailto && <> <a href={quoteStatus.mailto} className="form-status-link">Email us instead</a></>}</p>
            ) : (
              <small className="quote-form-note">
                Our team will reply to your email, usually within one business day.
              </small>
            )}
          </form>
        </section>

        {/* ==================================
            WHY CHOOSE US
        ================================== */}

        <section className="trust-section">
          <div className="trust-heading">
            <span className="section-tag">THE JAHAN APPROACH</span>
            <h2>Logistics built around your business.</h2>
            <p>
              Practical freight solutions, responsive communication and
              coordinated support for your shipping requirements.
            </p>
          </div>
          <div className="trust-grid">
            <article className="trust-card">
              <span className="trust-number">01</span>
              <h3>Dependable coordination</h3>
              <p>Keep your logistics requirements organized with a team focused on clear communication.</p>
            </article>
            <article className="trust-card">
              <span className="trust-number">02</span>
              <h3>Flexible solutions</h3>
              <p>Explore road, air, ocean freight and warehousing options based on your cargo needs.</p>
            </article>
            <article className="trust-card">
              <span className="trust-number">03</span>
              <h3>Customer-focused support</h3>
              <p>Get assistance discussing your shipment requirements from the first enquiry.</p>
            </article>
          </div>
        </section>

        {/* ==================================
            ABOUT SECTION
        ================================== */}

        <section className="about-section" id="about">
          <div className="about-image">
            <img
              src="https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1000&q=85"
              alt="Modern logistics warehouse"
              loading="lazy"
            />
          </div>

          <div className="about-content">
            <span className="section-tag">
              ABOUT JAHAN LOGISTICS
            </span>

            <h2>
              Making logistics work better for your business.
            </h2>

            <p>
              We aim to simplify transportation and logistics
              through dependable services, effective coordination
              and a customer-focused approach.
            </p>

            <Link to="/contact" className="primary-button">
              Get in Touch
              <ArrowRight size={18} />
            </Link>
          </div>
        </section>

        {/* ==================================
            CONTACT SECTION
        ================================== */}

        <section className="contact-section" id="contact">
          <div>
            <span className="section-tag">
              LET'S CONNECT
            </span>

            <h2>Have a shipment to move?</h2>

            <p>
              Talk to our team about your logistics requirements.
            </p>
          </div>

          <Link
            to="/contact"
            className="primary-button"
          >
            Contact Our Team
            <ArrowRight size={18} />
          </Link>
        </section>
      </main>

      {/* ==================================
          FOOTER
      ================================== */}


      <footer className="footer" id="footer">
        <div className="footer-main">
          <div className="footer-brand-section">
            <Link to="/" className="footer-brand">
              <img
                src="/jahan-logistics-logo-transparent.png"
                alt="Jahan Logistics"
                className="footer-logo"
              />
            </Link>
            <p>Connecting possibilities through logistics.</p>
          </div>

          <div className="footer-column">
            <h3>Quick Links</h3>
            <Link to="/">Home</Link>
            <Link to="/about">About Us</Link>
            <Link to="/services">Our Services</Link>
            <Link to="/#tracking">Track Shipment</Link>
            <Link to="/contact">Contact</Link>
          </div>

          <div className="footer-column">
            <h3>Our Services</h3>
            <Link to="/services/road-freight">Road Freight</Link>
            <Link to="/services/air-freight">Air Freight</Link>
            <Link to="/services/ocean-freight">Ocean Freight</Link>
            <Link to="/services/warehousing">Warehousing</Link>
          </div>

          <div className="footer-column">
            <h3>Get in Touch</h3>
            <a href="mailto:Aliraza@jahanlogistics.com.pk">
              Email Our Team
            </a>
            <Link to="/contact">Request Information</Link>
            <Link to="/contact">Business Enquiries</Link>
          </div>
        </div>

        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} Jahan Logistics. All rights reserved.
          </span>

          <button
            type="button"
            className="back-to-top"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          >
            Back to top ↑
          </button>
        </div>
      </footer>

      {/* FLOATING CHAT BUTTON */}
      <button
        className="chat-button"
        onClick={() => setChatOpen(!chatOpen)}
        aria-label={chatOpen ? "Close support chat" : "Open customer support"}
        aria-expanded={chatOpen}
      >
        {chatOpen ? <X size={24} /> : <MessageCircle size={24} />}
      </button>

      {/* CHAT PANEL */}
      {chatOpen && (
        <div className="chat-panel" role="dialog" aria-label="Jahan Support chat">
          <div className="chat-header">
            <span>
              <Headset size={20} />
              Jahan Support
            </span>
            <small>Customer assistance</small>
          </div>

          <div className="chat-body" ref={chatBodyRef} aria-live="polite">
            {chatMessages.map((m, i) => (
              <p key={i} className={m.role === "user" ? "chat-message user" : "chat-message"}>
                {m.content}
              </p>
            ))}
            {chatSending && <p className="chat-message typing"><span /><span /><span /></p>}
            {chatMessages.length === 1 && !chatSending && (
              <div className="chat-quick">
                {["Track my shipment", "Get a quote", "Your services", "Contact the team"].map((q) => (
                  <button key={q} type="button" onClick={() => void sendChat(q)}>{q}</button>
                ))}
              </div>
            )}
          </div>

          <form
            className="chat-input"
            onSubmit={(e) => { e.preventDefault(); void sendChat(chatInput); }}
          >
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Type your message or tracking number…"
              aria-label="Chat message"
              maxLength={1000}
              disabled={chatSending}
            />
            <button type="submit" disabled={chatSending || !chatInput.trim()} aria-label="Send message">
              <Send size={18} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}

export default App;
