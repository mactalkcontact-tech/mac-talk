"use client";

import { useEffect } from "react";
import { initializeMacTalk } from "@/lib/legacy-site";
import ContactWidget from "./ContactWidget";

export default function HomePage() {
  useEffect(() => {
    initializeMacTalk();
  }, []);

  return (
    <>
      <header className="navbar">
        <a href="#home" className="logo">Mac<span>&</span>Talk<span className="logo-dot">.</span></a>
        <button type="button" className="menu-toggle" id="menuToggle" aria-label="Open navigation" aria-controls="navLinks" aria-expanded="false">☰</button>
        <nav className="nav-links" id="navLinks" aria-label="Main navigation">
          <a href="#home">Home</a><a href="#live">Live</a><a href="#upcoming">Upcoming</a><a href="/podcasts">Podcasts</a><a href="#ended">Past Lives</a><a href="#about">About</a><a href="/class-student.html">Our Students</a>
        </nav>
        <div className="nav-actions">
          <button type="button" className="nav-button account-button" id="accountButton">Create account</button>
          <a href="/podcasts" className="nav-button">All Podcasts ↗</a>
        </div>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-content">
            <span className="eyebrow">🎙️ STUDENT VOICES. REAL CONVERSATIONS.</span>
            <h1>Our Voices,<br /><span>Better Ideas!</span></h1>
            <p>Welcome to Mac&Talk — a student space for conversations, fresh perspectives, and stories told by students.</p>
            <div className="hero-actions"><a href="/podcasts" className="button button-dark">Discover Podcasts ↗</a><a href="#live" className="button button-light">🔴 Watch Live</a></div>
            <div className="hero-note"><span>✳</span> Listen. Connect. Share ideas.</div>
            <div className="class-tag">📚 Made for curious students · <strong>3eme Math</strong></div>
          </div>
          <div className="hero-art" aria-label="Podcast illustration">
            <div className="art-star star-one">✳</div><div className="art-star star-two">✦</div>
            <div className="art-circle"><div className="mic">🎙️</div></div>
            <div className="speech speech-one">YOUR VOICE!</div><div className="speech speech-two">LET&apos;S TALK 💬</div>
          </div>
        </section>

        <section className="section live-section" id="live">
          <div className="section-heading"><div><span className="eyebrow">HAPPENING NOW</span><h2>Live on <span>Mac&Talk</span></h2><p>Explore live sessions and join the conversation.</p><p className="public-access-note">Sign in only when you want to leave a rating or comment.</p></div><span className="live-indicator"><span className="live-dot" />LIVE NOW</span></div>
          <div className="connection-message" id="liveMessage" role="status" aria-live="polite">Loading live broadcasts…</div>
          <div className="carousel-shell"><button className="carousel-arrow carousel-arrow-left" type="button" data-carousel-target="liveGrid" data-direction="-1" aria-label="Scroll live sessions left">‹</button><div className="live-grid carousel-track" id="liveGrid" /><button className="carousel-arrow carousel-arrow-right" type="button" data-carousel-target="liveGrid" data-direction="1" aria-label="Scroll live sessions right">›</button></div>
          <p className="empty-message hidden" id="noLive">No live broadcasts right now. Check out our upcoming sessions!</p>
        </section>

        <section className="section upcoming-section" id="upcoming">
          <div className="section-heading"><div><span className="eyebrow">SAVE THE DATE</span><h2>Coming <span>Up</span></h2><p>Don&apos;t miss our next conversations.</p></div></div>
          <div className="carousel-shell"><button className="carousel-arrow carousel-arrow-left" type="button" data-carousel-target="upcomingGrid" data-direction="-1" aria-label="Scroll upcoming sessions left">‹</button><div className="upcoming-grid carousel-track" id="upcomingGrid" /><button className="carousel-arrow carousel-arrow-right" type="button" data-carousel-target="upcomingGrid" data-direction="1" aria-label="Scroll upcoming sessions right">›</button></div>
          <p className="empty-message hidden" id="noUpcoming">No upcoming broadcasts have been announced yet.</p>
        </section>

        <section className="section podcast-section" id="podcasts">
          <div className="section-heading"><div><span className="eyebrow">STUDENT VOICES · REAL CONVERSATIONS</span><h2>Explore <span>Podcasts</span></h2><p>Discover live audio podcast series, their hosts, guests, and upcoming conversations.</p></div><a href="/podcasts" className="all-podcasts-cta">All Podcasts <span>↗</span></a></div>
          <a href="/podcasts" className="home-podcast-entry"><span className="home-podcast-mic">🎙</span><span><strong>Find your next conversation</strong><small>Browse the complete Mac&amp;Talk podcast library and join live audio sessions.</small></span><b>Explore ↗</b></a>
        </section>

        <section className="section ended-section" id="ended">
          <div className="section-heading"><div><span className="eyebrow">THE CONVERSATION CONTINUES</span><h2>Ended <span>Lives</span></h2><p>Catch up on previous Mac&Talk conversations.</p></div></div>
          <div className="carousel-shell"><button className="carousel-arrow carousel-arrow-left" type="button" data-carousel-target="endedGrid" data-direction="-1" aria-label="Scroll ended sessions left">‹</button><div className="ended-grid carousel-track" id="endedGrid" /><button className="carousel-arrow carousel-arrow-right" type="button" data-carousel-target="endedGrid" data-direction="1" aria-label="Scroll ended sessions right">›</button></div>
          <p className="empty-message hidden" id="noEnded">No completed live sessions are available yet.</p>
        </section>

        <section className="community-steps" aria-labelledby="stepsTitle">
          <div className="section-heading"><div><span className="eyebrow">SIMPLE TO GET STARTED</span><h2 id="stepsTitle">Your next idea is <span>one click away.</span></h2><p>Explore Mac&Talk in three easy steps.</p></div></div>
          <div className="steps-grid">
            <article className="step-card"><span className="step-number">01</span><span className="step-icon" aria-hidden="true">🎧</span><h3>Discover</h3><p>Browse podcasts and find conversations that interest you.</p></article>
            <article className="step-card"><span className="step-number">02</span><span className="step-icon" aria-hidden="true">🔴</span><h3>Join</h3><p>Open a live session through its meeting link and take part.</p></article>
            <article className="step-card"><span className="step-number">03</span><span className="step-icon" aria-hidden="true">💬</span><h3>Share</h3><p>Sign in to rate, comment, and share your point of view.</p></article>
          </div>
        </section>

        <section className="about-section" id="about">
          <div className="about-copy"><div className="about-symbol" aria-hidden="true">💬</div><span className="eyebrow">MORE THAN A PODCAST</span><h2>Every voice has a story.</h2><p>Mac&Talk brings students together through honest conversations, different opinions, and shared ideas. It is a place to listen, learn, and let your voice be heard.</p><a className="button button-dark" href="/podcasts">Explore the platform ↗</a></div>
        </section>
      </main>

      <footer className="footer">
        <a href="#home" className="logo">Mac<span>&</span>Talk<span className="logo-dot">.</span></a><p>Our Voices, Better Ideas!</p><span className="footer-class">A space for student voices</span><a href="#about">About Mac&Talk</a><a href="#home">Back to top ↑</a>
        <small>© <span id="currentYear" /> Mac&Talk. All rights reserved.</small><small className="created-by">Created by <strong>Yassine</strong> ✨</small>
      </footer>
      <ContactWidget />

      <div className="account-modal" id="accountModal" hidden>
        <div className="account-backdrop" data-close-account />
        <section className="account-dialog" role="dialog" aria-modal="true" aria-labelledby="accountTitle">
          <button type="button" className="account-close" data-close-account aria-label="Close">×</button>
          <span className="eyebrow">MAC&TALK COMMUNITY</span><h2 id="accountTitle">Join the conversation</h2>
          <p className="account-description">Create a free account just to rate live sessions and podcasts or leave comments.</p>
          <div className="account-tabs"><button type="button" className="account-tab active" id="signupTab">Create account</button><button type="button" className="account-tab" id="loginTab">Log in</button></div>
          <form id="accountForm">
            <label className="account-field" id="accountNameField">Display name <input id="accountName" name="displayName" maxLength={60} autoComplete="nickname" placeholder="Your name" /></label>
            <label className="account-field">Email <input id="accountEmail" name="email" type="email" required autoComplete="email" placeholder="you@example.com" /></label>
            <label className="account-field">Password <input id="accountPassword" name="password" type="password" required minLength={6} autoComplete="new-password" placeholder="At least 6 characters" /></label>
            <button className="button button-dark account-submit" id="accountSubmit" type="submit">Create account</button><p className="account-status" id="accountStatus" role="status" aria-live="polite" />
          </form>
          <p className="account-footnote">This account is separate from host/admin access.</p>
        </section>
      </div>
    </>
  );
}
