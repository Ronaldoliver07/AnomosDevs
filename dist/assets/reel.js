const clamp = value => Math.min(1, Math.max(0, value));
const smooth = value => value * value * (3 - 2 * value);

export function createReelMotion(track, compact, reduced) {
  const frame = track.querySelector('.reel-surface');
  const button = frame.querySelector('.open-reel');
  const decoration = frame.querySelector('.reel-marks');
  const section = track.closest('.studio-intro');
  const path = section.querySelector('.reel-thread path');
  const tip = section.querySelector('.reel-thread circle');
  let length;
  let expanded;

  function render(height, headerMarker) {
    const bounds = track.getBoundingClientRect();
    const sectionBounds = section.getBoundingClientRect();
    const staticLayout = reduced.matches || compact.matches;
    if (staticLayout) {
      if (expanded !== true) {
        expanded = true;
        track.classList.add('reel-expanded');
        decoration.classList.add('marks-shown');
        button.classList.add('reel-ready');
      }
      return false;
    }
    const progress = clamp((height * .78 - bounds.top) / (height * .58));
    const shape = smooth(progress);
    const lift = Math.sin(progress * Math.PI);
    // The frame grows outward from the left thumbnail. A brief skew follows its acceleration.
    frame.style.setProperty('--frame-width', (44 + shape * 56) + '%');
    frame.style.setProperty('--frame-height', (47 + shape * 53) + '%');
    frame.style.setProperty('--frame-y', (-(1 - shape) * 106 + lift * 16) + 'px');
    frame.style.setProperty('--frame-x', (lift * 3.2) + '%');
    frame.style.setProperty('--frame-skew', (lift * -2.1) + 'deg');
    frame.style.setProperty('--button-reveal', smooth(clamp((progress - .45) / .48)));
    section.style.setProperty('--intro-travel', (-38 * smooth(clamp((height * .7 - sectionBounds.top) / height))) + 'px');

    const ready = progress >= .93;
    if (ready !== expanded) {
      expanded = ready;
      track.classList.toggle('reel-expanded', ready);
      decoration.classList.toggle('marks-shown', ready);
      button.classList.toggle('reel-ready', ready);
    }

    if (!reduced.matches && sectionBounds.bottom > 0 && sectionBounds.top < height) {
      const draw = smooth(clamp((height * .85 - sectionBounds.top) / Math.max(height, sectionBounds.height * .56)));
      path.style.strokeDashoffset = String(1 - draw);
      const point = path.getPointAtLength((length ??= path.getTotalLength()) * draw);
      tip.setAttribute('cx', point.x);
      tip.setAttribute('cy', point.y);
      tip.style.opacity = draw > .01 && draw < .998 ? '1' : '0';
    }
    const visibleFrame = frame.getBoundingClientRect();
    return visibleFrame.top < headerMarker && visibleFrame.bottom > headerMarker;
  }

  return { render };
}
