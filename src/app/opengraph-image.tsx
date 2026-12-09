import { ImageResponse } from 'next/og';

export const alt = 'PrimeDoctors — doctor appointments made simple';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/**
 * Brand OG card served at /opengraph-image for every locale route.
 * Rendered at build time by next/og (embedded default font).
 */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 80,
          backgroundColor: '#12324A',
          color: '#E5EEF2',
        }}
      >
        <div
          style={{
            position: 'absolute',
            width: 520,
            height: 520,
            borderRadius: 9999,
            backgroundColor: '#2DD4BF',
            opacity: 0.07,
            top: -220,
            right: -160,
            display: 'flex',
          }}
        />
        <div
          style={{
            position: 'absolute',
            width: 380,
            height: 380,
            borderRadius: 9999,
            backgroundColor: '#2DD4BF',
            opacity: 0.05,
            bottom: -180,
            left: -120,
            display: 'flex',
          }}
        />

        {/* Brand row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
          <div
            style={{
              width: 104,
              height: 104,
              borderRadius: 28,
              backgroundColor: '#2DD4BF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 72,
              fontWeight: 700,
              color: '#0B1620',
            }}
          >
            +
          </div>
          <div style={{ display: 'flex', fontSize: 52, fontWeight: 700 }}>Prime Doctors</div>
        </div>

        {/* Headline */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ display: 'flex', fontSize: 88, fontWeight: 700, lineHeight: 1.1 }}>
            Doctor appointments, made simple
          </div>
          <div style={{ display: 'flex', fontSize: 40, color: '#A9C3CE' }}>
            Describe your problem, find the right specialist, get a confirmed serial.
          </div>
        </div>

        {/* Footer */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', fontSize: 34, fontWeight: 600, color: '#2DD4BF' }}>
            primedoctors.vercel.app
          </div>
          <div style={{ display: 'flex', gap: 20, fontSize: 26, color: '#A9C3CE' }}>
            <div style={{ display: 'flex' }}>BMDC Verified</div>
            <div style={{ display: 'flex' }}>·</div>
            <div style={{ display: 'flex' }}>Serial by SMS</div>
            <div style={{ display: 'flex' }}>·</div>
            <div style={{ display: 'flex' }}>Bangla Support</div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
