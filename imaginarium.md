---
layout: default
title: Imaginarium
section: imaginarium
permalink: /imaginarium/
---

<div class="page-intro">
  <p class="eyebrow">Fuera de la ingeniería</p>
  <h1>Imaginarium.</h1>
  <p>Música, literatura, videojuegos y todo lo que despierta mi curiosidad.</p>
</div>

<div class="literature-callout">
  <div>
    <h2>Notas al margen</h2>
    <p>Reseñas, lecturas y reflexiones.</p>
  </div>
  <a class="button-secondary" href="{{ '/notas_al_margen/' | relative_url }}">Todas las notas →</a>
</div>

{% if site.categories.imaginarium and site.categories.imaginarium != empty %}
<section class="portfolio-section">
  <div class="section-title"><h2>Publicaciones de Imaginarium</h2></div>
  {% include post-list.html posts=site.categories.imaginarium %}
</section>
{% endif %}

<section class="portfolio-section">
  <div class="section-title"><h2>Lecturas recientes</h2></div>
  <div class="post-grid">
    {% for post in site.categories.notas_al_margen limit: 3 %}
      {% include post-card.html post=post %}
    {% else %}
      <p class="empty-state">Todavía no hay notas.</p>
    {% endfor %}
  </div>
</section>
