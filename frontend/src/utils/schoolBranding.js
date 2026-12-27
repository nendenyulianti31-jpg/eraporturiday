let faviconRequest = 0;

export function syncSchoolFavicon(source = '') {
  const request = ++faviconRequest;
  const links = () => Array.from(document.querySelectorAll('link[rel~="icon"], link[rel="shortcut icon"]'));
  const applyHref = (href, type) => {
    let targets = links();
    if (!targets.length) {
      const link = document.createElement('link');
      link.id = 'app-favicon';
      link.rel = 'icon';
      document.head.appendChild(link);
      targets = [link];
    }
    targets.forEach((link) => {
      link.href = href;
      link.type = type;
      if (type === 'image/png') link.sizes = '128x128';
    });
  };

  if (!source) {
    applyHref('/favicon.svg?v=20261227', 'image/svg+xml');
    return;
  }

  const image = new Image();
  image.onload = () => {
    if (request !== faviconRequest) return;
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.clearRect(0, 0, 128, 128);
    const scale = Math.min(112 / image.width, 112 / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    context.drawImage(image, (128 - width) / 2, (128 - height) / 2, width, height);
    applyHref(canvas.toDataURL('image/png'), 'image/png');
  };
  image.onerror = () => {
    if (request === faviconRequest) applyHref('/favicon.svg?v=20261227', 'image/svg+xml');
  };
  image.src = source;
}
