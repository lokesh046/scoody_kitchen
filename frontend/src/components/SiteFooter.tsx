import { Link, useNavigate } from 'react-router-dom';
import { useFeatureFlag, useFlagEntry, useVetEntryEnabled } from '../hooks/useFeatureFlag';
import { AppStoreBadges } from './AppStoreBadges';

export function SiteFooter({ className = 'bg-midnight' }: { className?: string }) {
  const navigate = useNavigate();
  const isKnowYourPetEnabled = useFeatureFlag('pets_know_your_pet', true);
  const isConsultationsEnabled = useVetEntryEnabled();
  const isCalorieCounterEnabled = useFeatureFlag('shop_calorie_counter', true);
  const journalEntry = useFlagEntry('journal');

  const goToHomeSection = (id: string) => {
    const section = document.getElementById(id);
    if (window.location.pathname === '/' && section) {
      section.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    } else {
      navigate(`/#${id}`);
    }
  };

  return (
    <footer className={`text-paper px-4 sm:px-6 md:px-8 ${className}`}>
      <div className="max-w-7xl mx-auto pt-16 pb-10 border-b border-paper border-opacity-10">
        <AppStoreBadges className="flex flex-wrap items-center justify-center gap-3 mb-8" />

        <div className="flex flex-col items-center text-center space-y-4 mb-14">
          <div className="w-16 h-16 sm:w-20 sm:h-20 logo-medallion flex items-center justify-center p-1 overflow-hidden shadow-lg">
            <img
              src="/scooby-logo-256.png"
              alt="Hearth & One Logo"
              width={80}
              height={80}
              className="w-full h-full object-contain select-none"
            />
          </div>
          <p className="font-display font-black text-2xl text-paper tracking-tight">Hearth & One</p>
        </div>
    
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-10 sm:gap-6 text-left">
          <div className="space-y-3.5">
            <p className="font-mono text-xs sm:text-sm uppercase tracking-[0.15em] text-turmeric font-bold">Explore</p>
            <ul className="space-y-2.5 font-body text-sm text-paper opacity-80">
              {/* Real <a href> links, not buttons+navigate() — a button with no href is
                  invisible to crawlers, so these were never discoverable from the footer at
                  all. Trailing slash matches the canonical prerendered URL (see Header.tsx's
                  navLinks comment) so this also never routes through a redirect. */}
              {isKnowYourPetEnabled && (
                <li><Link to="/pets/" className="hover:text-turmeric hover:opacity-100 transition-colors">Know Your Pet</Link></li>
              )}
              {isConsultationsEnabled && (
                <li><Link to="/consultations/" className="hover:text-turmeric hover:opacity-100 transition-colors">Locate Your Vet</Link></li>
              )}
              {isCalorieCounterEnabled && (
                <li><Link to="/recipe-calculator/" className="hover:text-turmeric hover:opacity-100 transition-colors">Count Their Calories</Link></li>
              )}
              {journalEntry.visible && (
                <li><Link to="/blog/" className="hover:text-turmeric hover:opacity-100 transition-colors">Journal &amp; Resources{journalEntry.label ? ` · ${journalEntry.label}` : ''}</Link></li>
              )}
            </ul>
          </div>
    
          <div className="space-y-3.5">
            <p className="font-mono text-xs sm:text-sm uppercase tracking-[0.15em] text-turmeric font-bold">Our Brand</p>
            <ul className="space-y-2.5 font-body text-sm text-paper opacity-80">
              <li><button onClick={() => navigate('/')} className="hover:text-turmeric hover:opacity-100 transition-colors cursor-pointer">Our Story</button></li>
              <li><button onClick={() => goToHomeSection('hearth-hound')} className="hover:text-turmeric hover:opacity-100 transition-colors cursor-pointer">Hearth &amp; Hound · Coming Soon</button></li>
            </ul>
          </div>
    
          <div className="space-y-3.5">
            <p className="font-mono text-xs sm:text-sm uppercase tracking-[0.15em] text-turmeric font-bold">Get In Touch</p>
            <ul className="space-y-2.5 font-body text-sm text-paper opacity-80">
              <li><Link to="/contact" className="hover:text-turmeric hover:opacity-100 transition-colors">Contact Us</Link></li>
              <li><a href="mailto:support@hearthandone.com" className="break-words hover:text-turmeric hover:opacity-100 transition-colors">support@hearthandone.com</a></li>
              <li><a href="https://www.instagram.com/hearth_and_one/" target="_blank" rel="noopener noreferrer" className="hover:text-turmeric hover:opacity-100 transition-colors">Instagram</a></li>
            </ul>
          </div>
    
          <div className="space-y-3.5">
            <p className="font-mono text-xs sm:text-sm uppercase tracking-[0.15em] text-turmeric font-bold">Legal</p>
            <ul className="space-y-2.5 font-body text-sm text-paper opacity-80">
              <li><Link to="/privacy" className="hover:text-turmeric hover:opacity-100 transition-colors">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-turmeric hover:opacity-100 transition-colors">Terms of Use</Link></li>
            </ul>
          </div>
        </div>
      </div>
    
      <div className="max-w-7xl mx-auto py-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <p className="font-mono text-[10px] uppercase tracking-wider text-paper opacity-50 text-center sm:text-left">
          © {new Date().getFullYear()} Hearth & One. Crafted with care for pet parents everywhere.
        </p>
        <div className="flex items-center gap-3">
          <a
            href="https://www.instagram.com/hearth_and_one/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Hearth & One on Instagram"
            className="flex items-center justify-center w-9 h-9 rounded-full border border-paper border-opacity-15 text-paper opacity-70 hover:opacity-100 hover:text-turmeric hover:border-turmeric transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
              <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
              <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
            </svg>
          </a>
        </div>
      </div>
    </footer>
  );
}
