export default function HelpButton() {
  return (
    <button
      type="button"
      aria-label="Help and support"
      className="fixed bottom-6 right-6 z-50 flex h-[48px] w-[48px] items-center justify-center rounded-2xl bg-black text-white shadow-lg transition hover:scale-105"
    >
      <svg width="24" height="20.8" viewBox="0 0 30 26" fill="none" aria-hidden>
        <rect x="1" y="1" width="28" height="22" rx="7" fill="white" />
        <rect x="9" y="8" width="3" height="6" rx="1.5" fill="black" />
        <rect x="18" y="8" width="3" height="6" rx="1.5" fill="black" />
      </svg>
    </button>
  );
}
