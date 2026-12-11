FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html styles.css landing.css border-beam.css script.js heron-mascot.js heron-particles.js manifest.webmanifest favicon.png favicon.ico robots.txt sitemap.xml ed707595a3714105a93153b1cc2f12a7.txt /usr/share/nginx/html/
COPY assets/ /usr/share/nginx/html/assets/
COPY privacy/ /usr/share/nginx/html/privacy/
COPY contracting/ /usr/share/nginx/html/contracting/
COPY community/ /usr/share/nginx/html/community/
COPY education/ /usr/share/nginx/html/education/
COPY build/ /usr/share/nginx/html/build/
COPY systems/ /usr/share/nginx/html/systems/
COPY work/ /usr/share/nginx/html/work/
COPY learn/ /usr/share/nginx/html/learn/
COPY research/ /usr/share/nginx/html/research/
COPY about/ /usr/share/nginx/html/about/
COPY now/ /usr/share/nginx/html/now/
COPY contact/ /usr/share/nginx/html/contact/
RUN find /usr/share/nginx/html -type d -exec chmod 755 {} + \
    && find /usr/share/nginx/html -type f -exec chmod 644 {} +

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --quiet --tries=1 --spider http://127.0.0.1/health || exit 1
