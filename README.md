
<div align="center">

# ◈ DC — Theme Color

**Customize your interface. Create your own atmosphere.**

![Version](https://img.shields.io/badge/Version-0.1.8-9333EA?style=for-the-badge)
![JavaScript](https://img.shields.io/badge/JavaScript-17131F?style=for-the-badge&logo=javascript)
![CSS](https://img.shields.io/badge/CSS-17131F?style=for-the-badge&logo=css&logoColor=A855F7)
![Tests](https://img.shields.io/badge/Manual%20Tests-11%2F11-238636?style=for-the-badge)

*An independent userscript for Dreadcast.*

[English](#english) · [Français](#français)

<img src="./preview.webp" width="600" alt="Purple theme live preview"/>

</div>

---

## English

### ◈ Overview

DC Theme Color is a browser userscript designed to customize
the visual appearance of Dreadcast.

It provides a dedicated configuration panel, allowing users
to create personalized color schemes, manage profiles
and preview changes directly.

### ◈ Features

- Custom interface colors
- Hexadecimal color validation
- Live theme preview
- Multiple color profiles
- Profile creation, duplication, renaming and deletion
- Draggable and resizable configuration panel
- Persistent local settings
- Optional interface asset replacement
- Restoration of original assets

### ◈ Technologies

| Technology | Purpose |
| :--- | :--- |
| JavaScript | Application logic and event handling |
| CSS | Interface styling and customization |
| HTML | Configuration panel structure |
| DOM API | Dynamic interface manipulation |
| MutationObserver | Detection of interface changes |
| Tampermonkey API | Local storage and stylesheet requests |

### ◈ Installation

1. Install the Tampermonkey browser extension.
2. Open the JavaScript file included in this repository.
3. Create a new script in Tampermonkey.
4. Copy and paste the source code.
5. Save the script.
6. Open Dreadcast.
7. Click the **TC** button to access the settings.

### ◈ Functional testing

Manual testing performed on December 2, 2026.

| Test | Result |
| :--- | :---: |
| Game loading | PASS |
| TC button visibility | PASS |
| Panel opening and closing | PASS |
| Panel movement and resizing | PASS |
| Live color preview | PASS |
| Interface color customization | PASS |
| Profile creation and storage | PASS |
| Asset replacement | PASS |
| Original asset restoration | PASS |
| Settings persistence after reload | PASS |
| Observed game performance | PASS |

**Result: 11/11 manual tests passed.**

These results reflect a single manual testing session,
not automated or cross-browser testing.

### ◈ Known limitations

- Compatibility depends on the current Dreadcast interface.
- Asset replacement relies on externally hosted images.
- Large DOM scans may affect performance on some systems.
- Advanced font and glow controls affect the local preview.
- The interface is currently available in French.

---

## Français

### ◈ Présentation

DC Theme Color est un userscript permettant de personnaliser
l'apparence visuelle de Dreadcast.

Son panneau de configuration permet de créer des thèmes,
de gérer plusieurs profils et de visualiser les modifications
avant leur application.

### ◈ Fonctionnalités

- Personnalisation des couleurs de l'interface
- Validation des codes hexadécimaux
- Aperçu des couleurs en direct
- Création et gestion de profils
- Duplication, renommage et suppression des profils
- Fenêtre déplaçable et redimensionnable
- Sauvegarde locale des paramètres
- Remplacement optionnel des images et icônes
- Restauration des images originales

### ◈ Installation

1. Installer l'extension Tampermonkey.
2. Ouvrir le fichier JavaScript du dépôt.
3. Créer un nouveau script dans Tampermonkey.
4. Copier et coller le code source.
5. Enregistrer le script.
6. Ouvrir Dreadcast.
7. Cliquer sur le bouton **TC**.

### ◈ Tests fonctionnels

Les 11 tests fonctionnels manuels réalisés
le 2 décembre 2026 ont été validés.

Aucune anomalie n'a été constatée durant cette session.

Ces résultats ne constituent pas une garantie
de compatibilité avec tous les navigateurs.

### ◈ Limites connues

- Dépendance à la structure de l'interface de Dreadcast.
- Dépendance à des images hébergées sur un service externe.
- Risque potentiel de ralentissement lors de l'analyse du DOM.
- Réglages avancés de police et de néon limités à l'aperçu.

---

## ◈ Project structure

| File | Description |
| :--- | :--- |
| `DC-Theme-Color-v0.1.8.user.js` | Userscript source code |
| `preview.webp` | Theme preview screenshot |
| `README.md` | Project documentation |

---

## ◈ Credits & Disclaimer

**Project:** AdwynaDev

Personal learning project developed with AI assistance.

Project conception, feature selection, visual direction,
functional testing and iterative improvements by AdwynaDev,
with AI-assisted code development.

External asset references originate from
Thème Horny v1.3.2 and are hosted on Imgur.

Third-party asset authorship and distribution permissions
are pending verification.

Dreadcast and its original visual assets belong
to their respective rights holders.

This is an independent, unofficial project
and is not affiliated with Dreadcast.

Public distribution and licensing are pending review.

---

<div align="center">

### LEARN · BUILD · CREATE

**Developed by AdwynaDev**

[![GitHub](https://img.shields.io/badge/ADWYNADEV-512DA8?style=for-the-badge&logo=github&logoColor=white)](https://github.com/AdwynaDev)

*Every project is an opportunity to learn.*

</div>
