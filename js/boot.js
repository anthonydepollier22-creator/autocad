// Page d'accueil : redirections et repérage de l'application installée (avant l'affichage)
// Compatibilité : les anciens liens partagés pointaient l'éditeur sur index.html
if (/[?&](ex|theme|modal)=/.test(location.search)) {
  location.replace('app.html' + location.search);
}
// Déjà dans l'application (bureau ou Android) : pas de section « Télécharger »
if (/Electron\//.test(navigator.userAgent) || window.Capacitor) document.documentElement.classList.add('in-app');
