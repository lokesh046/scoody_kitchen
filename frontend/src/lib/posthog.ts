import posthog from 'posthog-js'

// No-ops until VITE_POSTHOG_KEY is set (beta only for now — see .env.beta).
// Get the key from your PostHog project settings (posthog.com -> Project Settings -> API Keys).
export function initPostHog() {
  const key = import.meta.env.VITE_POSTHOG_KEY
  if (!key) return

  posthog.init(key, {
    api_host: import.meta.env.VITE_POSTHOG_HOST || 'https://us.i.posthog.com',
    capture_pageview: true,
    capture_pageleave: true,
    autocapture: true, // clicks, form submits, etc. with no extra code
  })
}

export { posthog }
