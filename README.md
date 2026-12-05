# Anomos Devs

Run `npm start` from this directory and open the address printed in the terminal. The six prebuilt pages are in `dist/`. Node.js 18 or later is sufficient. No dependency installation is required.

## Editing

Change studio copy, values, contacts, official social URLs, newsletter endpoint, project details and media in `content.mjs`. Run `npm run build` after editing content or templates. Styles and browser interactions are in `dist/assets/`.

Serve `dist/` at the root of a static host with directory indexes. Set `studio.origin` to the deployed origin when changing hosts. The public routes are `/`, `/about/`, `/projects/`, both project detail routes and `/contact/`.

## Replacing media

Place media files inside `dist/media/` and configure their paths from the site root. Images accept an object such as `{ src: '/media/project.webp', alt: 'Description of the project' }`. The same slots accept AVIF, PNG, and MP4 or WebM with an optional poster. The reel dialog enables playback when its slot has a video source. Set a project’s `launchUrl` when it launches.

For a custom hero or philosophy scene, provide `{ src: '/media/scene.glb', adapter: '/media/scene.mjs' }`. The adapter exports `mount(element, { src, reducedMotion })`. It controls its renderer and can return `progress(ratio)` and `destroy()` methods. The outer wrapper retains its layout and scroll choreography. A GLB or GLTF file requires a renderer adapter.

The newsletter endpoint receives a JSON POST with an `email` field. Return a successful HTTP status only once the subscription is accepted. Enquiries and social profiles become links when their values are configured.

Geist and IBM Plex Mono are bundled locally. Their licenses are included alongside the fonts.
