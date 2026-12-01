import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * O desenho de "vem cá": ele sentado, encostado, e ela à frente dele, no colo, encostada ao peito, com o braço dele à
 * volta dela. Os traços desenham-se devagar (primeiro ele, depois ela, por fim o coração).
 */
@Component({
  selector: 'app-guide-lap',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="20 20 210 170" role="img" aria-hidden="true">
      <g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.4">
        <path class="ground" d="M30 170 H220" pathLength="1" />
        <g class="him">
          <circle cx="176" cy="50" r="13" pathLength="1" style="--d: 0" />
          <path d="M175 64 C 176 96, 180 132, 186 167" pathLength="1" style="--d: 1" />
          <path d="M186 167 C 168 150, 150 128, 136 116 C 126 134, 116 152, 104 168" pathLength="1" style="--d: 2" />
        </g>
        <g class="her">
          <circle cx="160" cy="80" r="11.5" pathLength="1" style="--d: 3" />
          <path class="hair" d="M166 70 C 174 74, 174 86, 168 94" pathLength="1" style="--d: 3.5" />
          <path d="M163 93 C 160 118, 156 142, 156 167" pathLength="1" style="--d: 4" />
          <path d="M156 167 C 138 152, 124 150, 112 152 C 96 156, 80 164, 64 168" pathLength="1" style="--d: 5" />
          <path d="M161 102 C 150 116, 142 122, 134 120" pathLength="1" style="--d: 6" />
        </g>
        <g class="him">
          <path d="M176 76 C 168 100, 158 118, 140 130" pathLength="1" style="--d: 7" />
        </g>
        <path class="heart" d="M200 32 c -4 -6 -12 -2 -8 5 l 8 7 l 8 -7 c 4 -7 -4 -11 -8 -5 z" />
      </g>
    </svg>
  `,
  styles: `
    :host {
      display: block;
      width: min(300px, 78vw);
    }
    svg {
      display: block;
      width: 100%;
      height: auto;
      overflow: visible;
    }
    path,
    circle {
      stroke-dasharray: 1;
      stroke-dashoffset: 1;
      animation: draw 1100ms cubic-bezier(0.4, 0, 0.2, 1) forwards;
      animation-delay: calc(var(--start, 400ms) + var(--d, 0) * 520ms);
    }
    .him {
      stroke: #fbd3c4;
      filter: drop-shadow(0 0 6px rgba(251, 211, 196, 0.45));
    }
    .her {
      stroke: #f0a0a8;
      filter: drop-shadow(0 0 6px rgba(240, 160, 168, 0.45));
    }
    .hair {
      stroke-width: 2.4;
    }
    .ground {
      stroke: rgba(255, 224, 234, 0.18);
      stroke-width: 1.5;
      animation-delay: 0ms;
    }
    .heart {
      stroke: #f0a0a8;
      stroke-width: 1.6;
      fill: #f0a0a8;
      stroke-dasharray: none;
      stroke-dashoffset: 0;
      opacity: 0;
      transform-origin: 200px 38px;
      transform-box: view-box;
      animation:
        pop 900ms cubic-bezier(0.3, 1.6, 0.5, 1) calc(var(--start, 400ms) + 8.2 * 520ms) forwards,
        beat 1.6s ease-in-out calc(var(--start, 400ms) + 8.2 * 520ms + 900ms) infinite;
    }
    @keyframes draw {
      to {
        stroke-dashoffset: 0;
      }
    }
    @keyframes pop {
      from {
        opacity: 0;
        transform: scale(0.2);
      }
      to {
        opacity: 1;
        transform: scale(1);
      }
    }
    @keyframes beat {
      0%, 100% {
        transform: scale(1);
      }
      15% {
        transform: scale(1.2);
      }
      30% {
        transform: scale(1);
      }
      45% {
        transform: scale(1.12);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      path,
      circle,
      .heart {
        animation: none;
        stroke-dashoffset: 0;
        opacity: 1;
      }
    }
  `,
})
export class GuideLap {}
