const crmApiOrigin = '';
const apiURL = (path) => new URL(path, crmApiOrigin || window.location.origin).href;
