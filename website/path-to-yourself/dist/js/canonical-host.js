// Both hosts serve the same static publication. Keep old links usable while
// directing visitors to the brand's domain. Preview hosts must not redirect.
(() => {
  if (window.location.hostname !== 'put-k-sebe-matrix.sabinams.chatgpt.site') return;
  const { pathname, search, hash } = window.location;
  window.location.replace(`https://path-to-yourself.uz${pathname}${search}${hash}`);
})();
