# Cartes Réseau : switch Netgear et CPL devolo

Deux cartes Lovelace dans le style des [Cartes Serveur HA](https://github.com/Marlboro62/serveur-ha-card) de Marlboro62 (thème bleu nuit, clair ou Home Assistant), dans un seul fichier, sans dépendance.

<img src="apercu.png" alt="Switch Netgear et courant porteur devolo" width="700">

| Type | Carte |
| --- | --- |
| `custom:switch-netgear-card` | **Switch Netgear Plus** (GS105E, GS108E, GS308E…, intégration HACS *Netgear Plus*) : ports en façade avec vitesse de lien (vert 1 G, orange 100 M), activité, détail d'un port d'un appui, débits et trafic total, redémarrage confirmé en deux appuis |
| `custom:cpl-devolo-card` | **Courant porteur devolo** (intégration *devolo Home Network*) : débit physique de chaque liaison entre adaptateurs (orange sous 250 Mbit/s, rouge sous 100), adaptateurs en ligne, firmware, LED, identification, appairage et redémarrage confirmés en deux appuis |

## Installation

1. Copiez `reseau-cards.js` dans `/config/www/`.
2. **Paramètres › Tableaux de bord › ⋮ › Ressources › Ajouter** : `/local/reseau-cards.js`, type **Module JavaScript**.
3. Rechargez la page (Ctrl+F5) et ajoutez les cartes **Switch Netgear** et **Courant porteur devolo**.

## YAML

```yaml
type: custom:switch-netgear-card
uplink: 8            # port relié à la box : icône globe, jamais coupé depuis la carte
names:
  p1: PC bureau
  p4: NAS
  p8: Box
port_toggle: false   # true : bouton « Couper le port » dans le détail (double appui)
rate_max: 1000       # Mbit/s, pleine échelle des barres
theme: v2            # v2, auto ou ha
```

```yaml
type: custom:cpl-devolo-card
title: Courant porteur
rate_warn: 250
rate_alert: 100
theme: v2
```

Les entités sont trouvées seules : le switch par ses capteurs `binary_sensor.*_port_N_status`, les adaptateurs devolo par le registre des appareils. Les entités indisponibles (reliquats d'un ancien appairage) sont ignorées.
