"use client";

import { useEffect, useRef, useState } from "react";

const FORMSPREE_ENDPOINT = "https://formspree.io/f/xzedlgrg";

export default function ContactWidget() {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "">("");
  const [sending, setSending] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!formRef.current) return;
    setSending(true); setStatus(""); setStatusType("");
    try {
      const data = new FormData(formRef.current);
      data.set("_subject", "Mac&Talk — Contact Us");
      const response = await fetch(FORMSPREE_ENDPOINT, { method: "POST", body: data, headers: { Accept: "application/json" } });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        const details = Array.isArray(result.errors) ? result.errors.map((item: { message?: string }) => item.message).filter(Boolean).join(" ") : "";
        throw new Error(details || "Formspree could not accept your message.");
      }
      setStatus("Your message was sent successfully. Thank you!"); setStatusType("success"); formRef.current.reset();
    } catch (error) {
      setStatus(`Could not send your message. Please try again. ${error instanceof Error && !/failed to fetch/i.test(error.message) ? error.message : "Check your internet connection and Formspree settings."}`);
      setStatusType("error");
    } finally { setSending(false); }
  }

  return <div className="contact-widget">
    {open && <section className="contact-panel" aria-label="Contact Mac&Talk">
      <div className="contact-panel-head"><div className="contact-head-icon">✉</div><div><h2>Contact Us</h2><p>Have a question or suggestion? Send us a message.</p></div><button className="contact-close" type="button" onClick={() => setOpen(false)} aria-label="Close contact form">×</button></div>
      <form ref={formRef} onSubmit={submit}>
        <label className="contact-field">Your name<input name="name" type="text" placeholder="Enter your name" autoComplete="name" maxLength={100} required /></label>
        <label className="contact-field">Your email<input name="email" type="email" placeholder="you@example.com" autoComplete="email" maxLength={254} required /></label>
        <label className="contact-field">Message<textarea name="message" rows={4} maxLength={3000} placeholder="Write your message..." required /></label>
        <button className="contact-send" type="submit" disabled={sending}>{sending ? "Sending..." : "Send Message　➤"}</button>
        <p className={`contact-status ${statusType}`} role="status" aria-live="polite">{status}</p>
      </form>
    </section>}
    <button type="button" className="contact-launcher" onClick={() => setOpen(value => !value)} aria-expanded={open}><span>✉</span> Contact Us</button>
  </div>;
}
