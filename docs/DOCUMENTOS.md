# Documentos académicos — PediatriLink

Proyecto: **PediatriLink: sistema de gestión de citas médicas pediátricas con asignación dinámica**  
Evento: **VI TECNOFINGNOVA 2026** · Universidad Dr. José Gregorio Hernández (UJGH)  
Eje temático: **Ingeniería de Software y Gestión de Software**

---

## 1. Entregables

| Archivo | Formato | Especificación | Estado |
|---|---|---|---|
| `docs/PediatriLink_Poster.pdf` | PDF | 90 × 120 cm vertical, 1 página, plantilla oficial, módulos 1–7 y referencias | Listo |
| `docs/PediatriLink_Extenso.pdf` | PDF | Carta, 14 páginas, Arial 12, 1,5, márgenes 2,5 cm | Listo |
| `docs/PediatriLink_Extenso.docx` | DOCX | Editable, mismo formato y contenido que el PDF | Listo |
| `docs/poster-pediatrilink.html` | HTML | Fuente editable del póster | Listo |
| `tools/build-poster.cjs` | Node.js | Genera el PDF del póster con Chromium | Listo |
| `tools/generate-extenso.py` | Python | Genera el DOCX del extenso con `python-docx` | Listo |
| `dist-android/medicitas-paciente.apk` | APK | Portal de familias | Listo |
| `dist-android/medicitas-doctor.apk` | APK | Portal de pediatras | Listo |

---

## 2. Póster

- **Tamaño:** 900 × 1200 mm (2550,96 × 3402 pt), una sola página.
- **Formato:** fondo institucional oficial tomado de `Poster_PaperLab_Tecnofingnova2026_v2.pptx`, con los logotipos UJGH y VI TECNOFINGNOVA 2026 en la franja superior.
- **Estructura:** 1. Resumen · 2. Fundamentación teórica · 3. Metodología · 4. Resultados · 5. Discusiones · 6. Conclusiones · 7. Recomendaciones · Referencias bibliográficas.
- **Evidencia visual:** Figura 1 (arquitectura), Figura 2 (indicadores), Figura 3 (capturas de familias, pediatras y administración), Tabla 1 (módulos y roles) y código QR de la demo.
- **Datos de la demo:** familias y pediatras con `demo1234`; administración con `pediatrilink-admin`.

Para regenerarlo:

```bash
cd /home/drminus/medicitas
node tools/build-poster.cjs
```

> Requiere `puppeteer-core` y Chromium. El script usa el HTML y los recursos de `docs/poster-assets/`.

---

## 3. Extenso

- **Extensión:** 14 páginas (rango exigido: 12–15), incluyendo portada, cuerpo, tablas, figuras y referencias.
- **Papel:** carta (21,59 × 27,94 cm).
- **Márgenes:** 2,5 cm en los cuatro lados.
- **Tipografía:** Arial 12, texto justificado.
- **Interlineado:** 1,5.
- **Sangría:** 1,27 cm en la primera línea de cada párrafo.
- **Numeración:** números arábigos en la esquina superior derecha.
- **Título:** en mayúsculas, en español e inglés, 85 caracteres y 11/9 palabras (límite: 20 palabras / 90 caracteres).
- **Resumen:** 239 palabras; **Abstract:** 196 palabras (rango: 120–250).
- **Palabras clave:** 5 en español y 5 en inglés.
- **Referencias:** 20 fuentes en APA 7, orden alfabético, sangría francesa de 1,2 cm y página nueva.
- **Tablas y figuras:** 4 tablas y 3 figuras, numeradas, con título arriba y fuente abajo.
- **Declaración de IA:** incluida, con uso estimado del 20 % (límite: 30 %).
- **Autoría:** dos estudiantes y el docente tutor como coautor obligatorio (3 autores en total).

Para regenerarlo:

```bash
cd /home/drminus/medicitas
python3 tools/generate-extenso.py
cd docs
soffice --headless --convert-to pdf --outdir . PediatriLink_Extenso.docx
```

---

## 4. Datos pendientes antes de enviar

Reemplazar los marcadores en la portada, la tabla de identificación, las reseñas, el póster y el pie de autor:

1. Verificar los correos institucionales y los ORCID de los autores.
2. Confirmar el **orden de autores** y la condición académica de cada uno.
3. Verificar los correos institucionales de los estudiantes.
4. Confirmar la sede o el campus de adscripción y la fecha exacta de sometimiento.

El nombre y el correo del tutor ya están incorporados: **M. Sc. Luis M. Soto G. (Ing.)**, `luis.soto@ujgh.edu.ve`.

Los datos estudiantiles actuales provienen de la plantilla institucional:

| Autor | ORCID | Correo |
|---|---|---|
| Gabriel A. Escalante M. | 0009-0005-5754-5559 | gabrielescalante177@ujgh.edu.ve |
| Javier A. Suárez B. | 0009-0002-9396-2681 | javiersuarez366@ujgh.edu.ve |
| M. Sc. Luis M. Soto G. (Ing.) | No aplica | luis.soto@ujgh.edu.ve |

---

## 5. Demo y URLs

- Web (familias): <https://gabriel-escalante.infinityfreeapp.com/medicinas/paciente/>
- Panel administrativo: <https://gabriel-escalante.infinityfreeapp.com/medicinas/admin/>
- API local: `http://localhost:4000/api`
- API pública temporal: túnel de Cloudflare (la URL cambia al reiniciarlo).
- Clave administrativa: `pediatrilink-admin` (variable `MEDICITAS_ADMIN_KEY`).
- Contraseña de las cuentas demo: `demo1234`.

Cuentas de familias: `ana.lopez@correo.es` (Lucía), `carlos.mendez@correo.es` (Hugo) y `marta.duran@correo.es` (Valeria).  
Cuentas de pediatras: `elena.ruiz@clinicademo.es`, `marco.navarro@clinicademo.es`, `sofia.delgado@clinicademo.es`, `ivan.torres@clinicademo.es` y `lucia.fernandez@clinicademo.es`.

---

## 6. Limitaciones técnicas de la demo

- InfinityFree solo aloja archivos estáticos y PHP/MySQL; no ejecuta Node.js ni una API REST.
- Por eso la web se publica como build estático y la API se expone mediante un túnel temporal de Cloudflare.
- Si el túnel se reinicia, cambia la URL: hay que reconstruir la web y volver a subirla; los APK también deben apuntar a la nueva URL.
- Los APK actuales usan `http://localhost:4000/api` con `adb reverse` para la demostración en el teléfono.
- La validación fue funcional, con datos sintéticos; no hubo intervención clínica ni acceso a historias reales.

---

## 7. Lista de verificación

- [x] Póster en PDF, 90 × 120 cm, una página.
- [x] Logotipos UJGH y VI TECNOFINGNOVA 2026 en la franja superior.
- [x] Módulos 1–7 y referencias en el póster.
- [x] Extenso entre 12 y 15 páginas (14).
- [x] Carta, Arial 12, 1,5, márgenes de 2,5 cm y sangría de 1,27 cm.
- [x] Numeración superior derecha.
- [x] Título en español e inglés, en mayúsculas, dentro del límite.
- [x] Resumen y abstract entre 120 y 250 palabras.
- [x] Entre 3 y 5 palabras clave.
- [x] Al menos 20 referencias en APA 7 con sangría francesa.
- [x] Tablas y figuras numeradas, con título y fuente.
- [x] Declaración de uso de IA (20 %).
- [x] Nombre y correo del docente tutor incorporados.
- [x] Correos y ORCID de los autores incorporados.
- [ ] Confirmar autoría, correos y orden.
- [ ] Enviar el PDF del póster y el DOCX/PDF del extenso al comité.

---

## 8. Archivos fuente y recursos

- `docs/poster-assets/`: fondo oficial, capturas y QR.
- `docs/extenso-assets/`: encabezado institucional, arquitectura, flujo y capturas.
- `docs/landing-pediatrilink.html`: copia de la landing publicada.
- `RESUMEN.md`: resumen funcional y técnico del sistema.
- `README.md`: instalación, URLs, cuentas y clave administrativa.
- `docs/caso-de-ejemplo.md`: recorrido de uso con datos pediátricos.
