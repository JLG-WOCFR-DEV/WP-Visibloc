<!-- readme-explicatif-fr -->

# Visibloc · Afficher un bloc au bon endroit

Régler la visibilité de blocs WordPress en fonction de conditions et inspecter leur configuration dans l’éditeur.

*Version documentée sur la branche `main`, révision `cecba46f`.*

![Démo statique des badges de visibilité et de l’assistant.](docs/readme/01-apercu.webp)

*Démo statique des badges de visibilité et de l’assistant.* [Source](https://github.com/JLG-WOCFR-DEV/WP-Visibloc/blob/cecba46f9f2194e97b9e5b9333f45bf2eb0745ff/visi-bloc-jlg/docs/visual-debug.html)

## L’idée centrale

Les règles sont attachées aux blocs. L’extension relit leur contexte au moment du rendu et journalise des changements de configuration selon ses réglages.

## Suivre le code

- [`visi-bloc-jlg/visi-bloc-jlg.php`](https://github.com/JLG-WOCFR-DEV/WP-Visibloc/blob/cecba46f9f2194e97b9e5b9333f45bf2eb0745ff/visi-bloc-jlg/visi-bloc-jlg.php)
- [`visi-bloc-jlg/src/Plugin.php`](https://github.com/JLG-WOCFR-DEV/WP-Visibloc/blob/cecba46f9f2194e97b9e5b9333f45bf2eb0745ff/visi-bloc-jlg/src/Plugin.php)
- [`visi-bloc-jlg/includes/block-utils.php`](https://github.com/JLG-WOCFR-DEV/WP-Visibloc/blob/cecba46f9f2194e97b9e5b9333f45bf2eb0745ff/visi-bloc-jlg/includes/block-utils.php)
- [`visi-bloc-jlg/includes/audit-log.php`](https://github.com/JLG-WOCFR-DEV/WP-Visibloc/blob/cecba46f9f2194e97b9e5b9333f45bf2eb0745ff/visi-bloc-jlg/includes/audit-log.php)

## Stack technique

WordPress, PHP, JavaScript de l’éditeur et hooks de rendu de blocs.

## Essayer

Dans un site de test, appliquer une condition à un bloc simple, puis charger deux contextes différents et vérifier l’affichage correspondant.

Installer ou copier le dossier du plugin sur un site WordPress de test, puis activer l’extension dans l’administration.

## Pour aller plus loin

- [Guide d’origine](README-GUIDE.md)
- [Tutoriel Nodevember de yapitw, modèle éditorial](https://github.com/yapitw/nodevember/blob/main/2026/day02-furniture-v3-corner/tutorial/README.md)
