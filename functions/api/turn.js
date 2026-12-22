// GET /api/turn: TURN relay credentials for Night City co-op.
//
// The Metered API key lives in the Pages project as the secret
// METERED_API_KEY, so it never reaches the browser. The game asks this
// endpoint for ICE servers instead of calling Metered itself.
//
// Cloudflare Pages deploys anything under functions/ alongside the static
// site; `astro dev` does not run it, so locally the game falls back to
// direct connections only.

const METERED_APP = 'yearofmax';

// Only pages on this site may ask. This stops other sites from using the
// relay from their own pages; it cannot stop someone fetching it by hand,
// so keep a usage cap on the Metered side as well.
function allowed(origin) {
  if (!origin) return false;
  try {
    const { hostname, protocol } = new URL(origin);
    if (hostname === 'localhost' || hostname === '127.0.0.1') return true;
    if (protocol !== 'https:') return false;
    return (
      hostname === 'yearofmax.co.uk' ||
      hostname === 'www.yearofmax.co.uk' ||
      hostname === 'yearofmax.pages.dev' ||
      hostname.endsWith('.yearofmax.pages.dev')
    );
  } catch {
    return false;
  }
}

export async function onRequestGet({ request, env }) {
  // Same-origin fetches carry Referer but not always Origin.
  const origin = request.headers.get('Origin') ?? request.headers.get('Referer');
  if (!allowed(origin)) {
    return new Response('Forbidden', { status: 403 });
  }

  const key = env.METERED_API_KEY;
  if (!key) {
    return Response.json({ error: 'relay not configured' }, { status: 503 });
  }

  const upstream = await fetch(
    `https://${METERED_APP}.metered.live/api/v1/turn/credentials?apiKey=${encodeURIComponent(key)}`,
  );
  if (!upstream.ok) {
    return Response.json({ error: 'relay unavailable' }, { status: 502 });
  }

  return new Response(await upstream.text(), {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      // Lets the game's own local test server (serve.ps1) use the relay too.
      'Access-Control-Allow-Origin': new URL(origin).origin,
      Vary: 'Origin',
    },
  });
}
