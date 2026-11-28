#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Genera el extenso PediatriLink según las normativas de la VI TECNOFINGNOVA 2026."""
import os
from docx import Document
from docx.shared import Pt, Cm, RGBColor, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING, WD_BREAK
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.section import WD_SECTION
from docx.enum.style import WD_STYLE_TYPE
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(BASE, "docs", "extenso-assets")
OUT = os.path.join(BASE, "docs", "PediatriLink_Extenso.docx")

NAVY = RGBColor(0x0B, 0x2A, 0x4A)
BLUE = RGBColor(0x1F, 0x5F, 0xA8)
GREY = RGBColor(0x3D, 0x5B, 0x78)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)

TITLE_ES = "PEDIATRILINK: SISTEMA DE GESTIÓN DE CITAS MÉDICAS PEDIÁTRICAS CON ASIGNACIÓN DINÁMICA"
TITLE_EN = "PEDIATRILINK: PEDIATRIC MEDICAL APPOINTMENT MANAGEMENT SYSTEM WITH DYNAMIC ASSIGNMENT"

AUTHORS = [
    ("Gabriel A. Escalante M.", "0009-0005-5754-5559", "gabrielescalante177@ujgh.edu.ve", "Investigador principal"),
    ("Javier A. Suárez B.", "0009-0002-9396-2681", "javiersuarez366@ujgh.edu.ve", "Backend, datos y pruebas"),
    ("M. Sc. Luis M. Soto G. (Ing.)", "", "luis.soto@ujgh.edu.ve", "Docente tutor"),
]

doc = Document()

# ---------------------------------------------------------------- página y estilos
sec = doc.sections[0]
sec.page_width = Inches(8.5)
sec.page_height = Inches(11)
for attr in ("top_margin", "bottom_margin", "left_margin", "right_margin"):
    setattr(sec, attr, Cm(2.5))
sec.header_distance = Cm(1.25)

normal = doc.styles["Normal"]
normal.font.name = "Arial"
normal.font.size = Pt(12)
normal.element.rPr.rFonts.set(qn("w:eastAsia"), "Arial")
normal.paragraph_format.line_spacing_rule = WD_LINE_SPACING.ONE_POINT_FIVE
normal.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
normal.paragraph_format.space_after = Pt(0)
normal.paragraph_format.space_before = Pt(0)
normal.paragraph_format.first_line_indent = Cm(1.27)
normal.paragraph_format.widow_control = True


def make_style(name, size=12, bold=False, italic=False, caps=False, color=NAVY,
               before=0, after=0, indent=Cm(0), align=WD_ALIGN_PARAGRAPH.JUSTIFY,
               spacing=WD_LINE_SPACING.ONE_POINT_FIVE, keep_next=False):
    st = doc.styles.add_style(name, WD_STYLE_TYPE.PARAGRAPH)
    st.base_style = doc.styles["Normal"]
    st.font.name = "Arial"
    st.font.size = Pt(size)
    st.font.bold = bold
    st.font.italic = italic
    st.font.all_caps = caps
    st.font.color.rgb = color
    pf = st.paragraph_format
    pf.first_line_indent = indent
    pf.space_before = Pt(before)
    pf.space_after = Pt(after)
    pf.alignment = align
    pf.line_spacing_rule = spacing
    pf.keep_with_next = keep_next
    pf.widow_control = True
    return st


S_BODY = make_style("CuerpoPL", after=0, indent=Cm(1.27))
S_H1 = make_style("H1PL", bold=True, caps=True, before=5, after=3,
                  align=WD_ALIGN_PARAGRAPH.LEFT, keep_next=True)
S_H2 = make_style("H2PL", bold=True, before=5, after=1,
                  align=WD_ALIGN_PARAGRAPH.LEFT, keep_next=True)
S_CAP = make_style("RotuloPL", size=10, before=4, after=1,
                   align=WD_ALIGN_PARAGRAPH.LEFT, spacing=WD_LINE_SPACING.SINGLE,
                   keep_next=True)
S_SRC = make_style("FuentePL", size=9, italic=True, color=GREY, after=5,
                   align=WD_ALIGN_PARAGRAPH.LEFT, spacing=WD_LINE_SPACING.SINGLE)
S_REF = make_style("RefPL", after=0, align=WD_ALIGN_PARAGRAPH.LEFT)
S_REF.paragraph_format.left_indent = Cm(1.2)
S_REF.paragraph_format.first_line_indent = Cm(-1.2)
S_TBL = make_style("TablaPL", size=10, after=0, align=WD_ALIGN_PARAGRAPH.LEFT,
                   spacing=WD_LINE_SPACING.SINGLE)
S_CENTER = make_style("CentroPL", align=WD_ALIGN_PARAGRAPH.CENTER)
S_COVER_T = make_style("PortadaTituloPL", size=18, bold=True, caps=True,
                       before=0, after=6, align=WD_ALIGN_PARAGRAPH.CENTER, spacing=WD_LINE_SPACING.SINGLE)
S_COVER_S = make_style("PortadaSubPL", size=13, bold=True, italic=True, caps=True,
                       color=BLUE, before=0, after=0, align=WD_ALIGN_PARAGRAPH.CENTER,
                       spacing=WD_LINE_SPACING.SINGLE)
S_COVER_C = make_style("PortadaCentroPL", size=12, before=0, after=0,
                       align=WD_ALIGN_PARAGRAPH.CENTER, spacing=WD_LINE_SPACING.SINGLE)


def body(text):
    p = doc.add_paragraph(style=S_BODY)
    p.add_run(text)
    return p


def h1(text):
    return doc.add_paragraph(text, style=S_H1)


def h2(text):
    return doc.add_paragraph(text, style=S_H2)


def caption(kind, num, title):
    p = doc.add_paragraph(style=S_CAP)
    r = p.add_run("%s %d. " % (kind, num))
    r.bold = True
    p.add_run(title)
    return p


def source(text="Fuente: elaboración propia (2026)."):
    p = doc.add_paragraph(style=S_SRC)
    p.add_run(text)
    return p


def figure(path, num, title, width=14.6):
    caption("Figura", num, title)
    p = doc.add_paragraph(style=S_CENTER)
    p.paragraph_format.space_after = Pt(2)
    p.add_run().add_picture(path, width=Cm(width))
    source()


def shade(cell, hexcolor):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hexcolor)
    tcPr.append(shd)


def set_cell_text(cell, text, bold=False, color=None, align=WD_ALIGN_PARAGRAPH.LEFT):
    cell.text = ""
    p = cell.paragraphs[0]
    p.style = S_TBL
    p.alignment = align
    r = p.add_run(text)
    r.bold = bold
    r.font.name = "Arial"
    r.font.size = Pt(9)
    if color is not None:
        r.font.color.rgb = color


def table(headers, rows, widths, num, title, align_right=None):
    caption("Tabla", num, title)
    t = doc.add_table(rows=1, cols=len(headers))
    t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.autofit = False
    for i, h in enumerate(headers):
        c = t.rows[0].cells[i]
        set_cell_text(c, h, bold=True, color=WHITE)
        shade(c, "1F5FA8")
    for row in rows:
        cells = t.add_row().cells
        for i, val in enumerate(row):
            al = WD_ALIGN_PARAGRAPH.RIGHT if (align_right and i in align_right) else WD_ALIGN_PARAGRAPH.LEFT
            set_cell_text(cells[i], val, align=al)
    t.autofit = False
    tblPr = t._tbl.tblPr
    layout = OxmlElement("w:tblLayout")
    layout.set(qn("w:type"), "fixed")
    tblPr.append(layout)
    for i, w in enumerate(widths):
        t.columns[i].width = Cm(w)
        for r in t.rows:
            r.cells[i].width = Cm(w)
    for ri, r in enumerate(t.rows):
        trPr = r._tr.get_or_add_trPr()
        trPr.append(OxmlElement("w:cantSplit"))
        if ri == 0:
            trPr.append(OxmlElement("w:tblHeader"))
    source()
    return t


def page_break():
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(0)
    p.add_run().add_break(WD_BREAK.PAGE)


# ---------------------------------------------------------------- numeración
def add_page_number(section):
    hp = section.header.paragraphs[0]
    hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    hp.paragraph_format.first_line_indent = Cm(0)
    hp.paragraph_format.space_after = Pt(0)
    run = hp.add_run()
    run.font.name = "Arial"
    run.font.size = Pt(12)
    fld_begin = OxmlElement("w:fldChar")
    fld_begin.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = "PAGE"
    fld_sep = OxmlElement("w:fldChar")
    fld_sep.set(qn("w:fldCharType"), "separate")
    fld_end = OxmlElement("w:fldChar")
    fld_end.set(qn("w:fldCharType"), "end")
    run._r.append(fld_begin)
    run._r.append(instr)
    run._r.append(fld_sep)
    run._r.append(fld_end)


add_page_number(sec)

# ================================================================ PORTADA
p = doc.add_paragraph(style=S_CENTER)
p.paragraph_format.space_after = Pt(0)
p.add_run().add_picture(os.path.join(ASSETS, "encabezado.png"), width=Cm(16.4))

for text, st, before, after in [
    ("UNIVERSIDAD DR. JOSÉ GREGORIO HERNÁNDEZ", S_COVER_C, 18, 0),
    ("FACULTAD DE INGENIERÍA", S_COVER_C, 4, 0),
    ("VI TECNOFINGNOVA 2026", S_COVER_C, 4, 0),
]:
    q = doc.add_paragraph(style=st)
    q.paragraph_format.space_before = Pt(before)
    q.paragraph_format.space_after = Pt(after)
    r = q.add_run(text)
    r.bold = True
    if "TECNOFINGNOVA" in text:
        r.font.color.rgb = BLUE

q = doc.add_paragraph(style=S_COVER_C)
q.paragraph_format.space_before = Pt(24)
q.add_run("EXTENSO").bold = True

q = doc.add_paragraph(style=S_COVER_T)
q.paragraph_format.space_before = Pt(10)
q.add_run(TITLE_ES)

q = doc.add_paragraph(style=S_COVER_S)
q.paragraph_format.space_before = Pt(12)
q.add_run(TITLE_EN)

q = doc.add_paragraph(style=S_COVER_C)
q.paragraph_format.space_before = Pt(24)
r = q.add_run("AUTORES")
r.bold = True
r.font.color.rgb = NAVY

for name, orcid, email, role in AUTHORS:
    q = doc.add_paragraph(style=S_COVER_C)
    q.paragraph_format.space_before = Pt(7)
    q.add_run(name).bold = True
    q2 = doc.add_paragraph(style=S_COVER_C)
    contact = ("ORCID: %s · %s" % (orcid, email)) if orcid else email
    q2.add_run(contact).font.size = Pt(10)
    q3 = doc.add_paragraph(style=S_COVER_C)
    q3.paragraph_format.space_before = Pt(1)
    r3 = q3.add_run(role)
    r3.font.size = Pt(9)
    r3.font.italic = True
    r3.font.color.rgb = GREY

q = doc.add_paragraph(style=S_COVER_C)
q.paragraph_format.space_before = Pt(20)
q.add_run("Adscripción: Universidad Dr. José Gregorio Hernández, Facultad de Ingeniería.\n"
          "Eje temático: Ingeniería de Software y Gestión de Software.")

# regla y pie institucional
q = doc.add_paragraph(style=S_COVER_C)
q.paragraph_format.space_before = Pt(14)
q.paragraph_format.space_after = Pt(4)
pPr = q._p.get_or_add_pPr()
pBdr = OxmlElement("w:pBdr")
bottom = OxmlElement("w:bottom")
bottom.set(qn("w:val"), "single"); bottom.set(qn("w:sz"), "8")
bottom.set(qn("w:space"), "1"); bottom.set(qn("w:color"), "1F5FA8")
pBdr.append(bottom); pPr.append(pBdr)
q.add_run("")

q = doc.add_paragraph(style=S_COVER_C)
r = q.add_run("VI JORNADA DE INVESTIGACIÓN, INNOVACIÓN Y TRANSFERENCIA TECNOLÓGICA")
r.bold = True; r.font.size = Pt(10); r.font.color.rgb = NAVY
q = doc.add_paragraph(style=S_COVER_C)
r = q.add_run("Extenso · Eje 1: Ingeniería de Software y Gestión de Software")
r.font.size = Pt(9.5); r.font.italic = True; r.font.color.rgb = GREY
q = doc.add_paragraph(style=S_COVER_C)
q.paragraph_format.space_before = Pt(3)
r = q.add_run("Venezuela, noviembre de 2026")
r.font.size = Pt(10)

page_break()

# ================================================================ DATOS DE IDENTIFICACIÓN
h1("Datos de identificación")
q = doc.add_paragraph(style=S_BODY)
q.paragraph_format.first_line_indent = Cm(0)
q.paragraph_format.space_after = Pt(6)
r = q.add_run("Título en español: "); r.bold = True
q.add_run(TITLE_ES)
q = doc.add_paragraph(style=S_BODY)
q.paragraph_format.first_line_indent = Cm(0)
q.paragraph_format.space_after = Pt(10)
r = q.add_run("Title: "); r.bold = True
q.add_run(TITLE_EN)

caption("Tabla", 1, "Datos de identificación de los autores")
t = doc.add_table(rows=1, cols=4)
t.style = "Table Grid"
t.alignment = WD_TABLE_ALIGNMENT.CENTER
for i, h in enumerate(["Nombre y apellido", "Condición", "Correo institucional", "ORCID"]):
    c = t.rows[0].cells[i]
    set_cell_text(c, h, bold=True, color=WHITE)
    shade(c, "1F5FA8")
for name, orcid, email, role in AUTHORS:
    cells = t.add_row().cells
    set_cell_text(cells[0], name, bold=True)
    set_cell_text(cells[1], "Estudiante" if "tutor" not in role.lower() else "Docente tutor")
    set_cell_text(cells[2], email)
    set_cell_text(cells[3], orcid if orcid else "—")
t.autofit = False
tblPr = t._tbl.tblPr
layout = OxmlElement("w:tblLayout")
layout.set(qn("w:type"), "fixed")
tblPr.append(layout)
for i, w in enumerate([5.3, 2.4, 4.6, 4.2]):
    t.columns[i].width = Cm(w)
    for r in t.rows:
        r.cells[i].width = Cm(w)
for r in t.rows:
    trPr = r._tr.get_or_add_trPr()
    trPr.append(OxmlElement("w:cantSplit"))
source()

h2("Reseñas curriculares")
body("Gabriel A. Escalante M. es estudiante de pregrado de la Facultad de Ingeniería de la UJGH e "
     "investigador principal del proyecto. Participó en el análisis de requisitos, la arquitectura, el "
     "portal de familias, la aplicación móvil y la validación funcional. Sus intereses son el desarrollo "
     "web, la gestión de productos y la salud digital.")
body("Javier A. Suárez B. es estudiante de pregrado de la Facultad de Ingeniería de la UJGH y tuvo a su "
     "cargo el backend, el modelo de datos y las pruebas automatizadas. Contribuyó a la asignación "
     "dinámica y a la matriz de trazabilidad. Sus intereses son las arquitecturas web y la calidad del "
     "software.")
body("M. Sc. Luis M. Soto G. (Ing.) es docente de la Facultad de Ingeniería de la UJGH y tutor "
     "del proyecto. Acompañó la definición metodológica, la revisión académica y la validación del "
     "producto.")

# ================================================================ RESUMEN
h1("Resumen")
body("Se desarrolló PediatriLink, un sistema web y móvil para la gestión de citas médicas pediátricas "
     "con asignación dinámica de consultorios, orientado a familias, pediatras y personal administrativo "
     "de un centro de atención infantil. La investigación respondió a la necesidad de sustituir el "
     "agendamiento telefónico y las agendas dispersas por un flujo único que integrara disponibilidad, "
     "reserva, confirmación y ocupación física. El estudio se sustentó en el Modelo de Aceptación de "
     "Tecnología, la teoría de colas, el agendamiento dinámico de citas y los principios de ingeniería de "
     "software para productos mínimos viables. Metodológicamente se asumió una investigación descriptiva "
     "con desarrollo tecnológico, enfoque mixto y cuatro iteraciones Scrum; se aplicaron revisión "
     "documental, entrevistas semiestructuradas, observación del proceso, prototipado incremental y "
     "pruebas funcionales de caja negra sobre treinta y dos escenarios. Los resultados evidenciaron que el "
     "prototipo ejecutó la reserva presencial y por videoconsulta, calculó los huecos disponibles, asignó "
     "automáticamente consultorios compatibles con la sede y la especialidad, y reflejó la ocupación en un "
     "panel administrativo. La totalidad de los escenarios funcionales resultó satisfactoria y la "
     "validación heurística no detectó errores críticos de interacción. Se concluyó que la integración de "
     "agenda, disponibilidad y consultorios en una sola plataforma reduce la coordinación manual, mejora "
     "la trazabilidad de la cita y aporta transparencia operativa; la validación fue funcional y no "
     "clínica, por lo que se recomienda un piloto con usuarios reales.")
p = doc.add_paragraph(style=S_BODY)
p.paragraph_format.first_line_indent = Cm(0)
p.paragraph_format.space_before = Pt(6)
r = p.add_run("Palabras clave: "); r.bold = True
p.add_run("gestión de citas médicas; pediatría; agendamiento dinámico; consultorios; ingeniería de software.")

# ================================================================ ABSTRACT
h1("Abstract")
body("PediatriLink, a web and mobile system for managing pediatric medical appointments with dynamic "
     "room assignment, was developed for families, pediatricians, and administrative staff at a "
     "children's care center. The research addressed the need to replace telephone scheduling and "
     "scattered agendas with a single flow integrating availability, booking, confirmation, and physical "
     "occupancy. The study was grounded in the Technology Acceptance Model, queueing theory, dynamic "
     "appointment scheduling, and software engineering principles for minimum viable products. "
     "Methodologically, a descriptive study with technological development, a mixed approach, and four "
     "Scrum iterations was adopted; documentary review, semi-structured interviews, process observation, "
     "incremental prototyping, and black-box functional testing of thirty-two scenarios were applied. "
     "Results showed that the prototype executed in-person and video-consultation bookings, calculated "
     "available slots, automatically assigned rooms compatible with the site and specialty, and displayed "
     "occupancy in an administrative panel. All functional scenarios were successful, and heuristic "
     "validation found no critical interaction errors. It was concluded that integrating agenda, "
     "availability, and rooms into a single platform reduces manual coordination, improves appointment "
     "traceability, and provides operational transparency; validation was functional rather than "
     "clinical, so a pilot with real users is recommended.")
p = doc.add_paragraph(style=S_BODY)
p.paragraph_format.first_line_indent = Cm(0)
p.paragraph_format.space_before = Pt(6)
r = p.add_run("Keywords: "); r.bold = True
p.add_run("medical appointment management; pediatrics; dynamic scheduling; consultation rooms; software engineering.")

# ================================================================ INTRODUCCIÓN
h1("Introducción")
body("La atención pediátrica combina una demanda variable, consultas breves y una coordinación estrecha "
     "entre familia, especialista y espacio físico. La digitalización de la salud amplió la reserva, el "
     "recordatorio y el seguimiento, y la telemedicina se consolidó como canal permanente (Dorsey y Topol, "
     "2016; World Health Organization [OMS], 2021). En pediatría, ese cambio exige interfaces "
     "claras para cuidadores y controles estrictos sobre la información del menor (Curfman et al., 2021; Casey et al., 2024).")
body("Muchos centros infantiles mantienen procesos manuales apoyados en llamadas, mensajería y hojas de "
     "cálculo. Esa combinación produce dobles reservas, cupos perdidos y una asignación tardía del "
     "consultorio. La literatura señala que la capacidad, la duración de los huecos, la prioridad clínica "
     "y las ausencias condicionan el desempeño del servicio (Gupta y Denton, 2008; Green y Savin, 2008). "
     "La programación de acceso abierto requiere reglas claras e información confiable (Samorani y LaGanga, 2015).")
body("En el centro estudiado, la reserva se hacía por teléfono y el consultorio se decidía el mismo día, "
     "sin una vista consolidada de la ocupación. Las familias desconocían el estado de su cita y los "
     "pediatras no tenían un registro único de la agenda. De allí surgió la pregunta: ¿cómo gestionar las "
     "citas pediátricas y asignar dinámicamente los consultorios disponibles sin aumentar la carga "
     "administrativa? El propósito fue desarrollar un sistema web y móvil que integrara reserva, "
     "disponibilidad y ocupación en un solo flujo verificable.")
body("La justificación se apoyó en tres argumentos. La utilidad y la facilidad de uso son condiciones "
     "centrales para la adopción (Davis, 1989; Venkatesh et al., 2003); la reducción de la coordinación "
     "manual disminuye errores y libera tiempo del personal (Lewis, 2018); y la trazabilidad de la cita "
     "aporta transparencia y facilita la auditoría (Kruse et al., 2018). El aporte consistió en extender "
     "el agendamiento con una regla de asignación de consultorio ejecutada al confirmar la cita y visible "
     "en un panel administrativo.")
body("Para responder al propósito se formularon cuatro objetivos específicos:")
for text in [
    "1. Analizar el proceso de reserva y asignación de consultorios del centro pediátrico.",
    "2. Diseñar la arquitectura, el modelo de datos y las reglas de negocio del sistema.",
    "3. Implementar los portales, la aplicación móvil y el panel administrativo.",
    "4. Validar el prototipo mediante escenarios de caja negra y revisión heurística.",
]:
    q = doc.add_paragraph(style=S_BODY)
    q.paragraph_format.left_indent = Cm(1.27)
    q.paragraph_format.first_line_indent = Cm(-0.6)
    q.add_run(text)

# ================================================================ FUNDAMENTACIÓN
h1("Fundamentación teórica")
h2("Modelo de Aceptación de Tecnología")
body("El Modelo de Aceptación de Tecnología sostiene que la intención de uso depende de la utilidad "
     "percibida y de la facilidad de uso percibida (Davis, 1989). Estudios posteriores añadieron "
     "influencia social y condiciones facilitadoras, y confirmaron su capacidad para explicar la adopción "
     "en contextos organizacionales (Venkatesh et al., 2003). En pediatría, la utilidad se expresa en "
     "reservar sin llamadas y conocer el consultorio; la facilidad, en formularios claros y pocos pasos.")
body("Ese marco orientó decisiones verificables: portales separados por rol, mensajes de estado y un flujo "
     "breve de reserva. La revisión heurística comprobó que las tareas críticas se completaran sin "
     "asistencia externa. La aceptación no depende solo de la tecnología, sino de la adecuación entre "
     "tarea, interfaz y contexto de uso.")

h2("Teoría de colas y agendamiento dinámico")
body("La teoría de colas relaciona demanda, capacidad y espera. La fórmula de Little establece que el "
     "número medio de usuarios equivale a la tasa de llegada por el tiempo medio de permanencia (Little, "
     "1961). Esa relación explica por qué un aumento de demanda sin control de cupos eleva la espera. El "
     "sistema no optimiza matemáticamente la cola, pero hace visible la capacidad y limita la reserva a "
     "los huecos configurados por cada pediatra.")
body("El agendamiento dinámico ajusta oferta y demanda mediante prioridades, ventanas de reserva y "
     "disponibilidad de recursos (Ahmadi-Javid et al., 2017). PediatriLink combina una plantilla semanal "
     "estática con una disponibilidad que se recalcula según citas ocupadas, ausencias y duración de la "
     "consulta. Esa combinación reduce el riesgo de ofrecer un horario inexistente.")

h2("Gestión de consultorios y capacidad física")
body("La gestión de consultorios añade una restricción que suele omitirse: no basta con que el pediatra "
     "tenga un horario libre, también debe existir un espacio compatible con la sede y la especialidad. "
     "Esa restricción convierte el agendamiento en un problema de asignación de recursos, pues la cita "
     "consume tiempo profesional y capacidad física (Ahmadi-Javid et al., 2017). La asignación manual y "
     "tardía genera conflictos, traslados y tiempos muertos.")
body("En el sistema, el consultorio se modeló con sede, especialidad, capacidad y estado. Al confirmar una "
     "cita presencial se busca uno libre compatible; si no existe, la cita queda marcada para "
     "reasignación. Así se evita bloquear la atención y se conserva la trazabilidad de la decisión, que es "
     "visible en el panel administrativo.")

h2("Ingeniería de software, producto mínimo viable y diseño")
body("La ingeniería de software aporta el marco para construir un producto verificable y mantenible. El "
     "prototipado incremental valida requisitos antes de comprometer recursos, y Scrum "
     "organiza el trabajo en ciclos con objetivos y adaptación (Schwaber y Sutherland, 2020). La "
     "investigación de diseño complementa esa lógica: el conocimiento se produce al construir y evaluar un "
     "artefacto frente a un problema real (Hevner et al., 2004).")
body("El método de seis pasos de Peffers et al. (2007) —problema, objetivos, diseño, demostración, "
     "evaluación y comunicación— guió la trazabilidad entre requisitos, decisiones técnicas y evidencia. "
     "Esa trazabilidad permite afirmar que el sistema cumple los objetivos y no solo que la aplicación "
     "funciona.")

h2("Salud digital pediátrica y protección de datos")
body("La salud digital pediátrica combina oportunidades de acceso con riesgos de privacidad. La "
     "telemedicina mejora la continuidad y reduce desplazamientos, pero exige verificar identidad, "
     "proteger la conexión y adaptar el lenguaje a cuidadores y pacientes (Curfman et al., 2021; Kruse et "
     "al., 2017). La satisfacción aumenta cuando la experiencia es clara y la espera disminuye (Powell et al., 2017).")
body("La protección del menor impone minimizar datos, restringir el acceso por rol y conservar evidencia "
     "de acciones críticas. La OMS recomienda marcos éticos, seguridad y rendición de cuentas para la "
     "información digital (OMS, 2023). El prototipo aplicó tokens, contraseñas cifradas, separación de "
     "roles y datos sintéticos, base razonable para un piloto controlado.")

# ================================================================ METODOLOGÍA
h1("Metodología")
h2("Tipo y diseño de investigación")
body("Se realizó una investigación descriptiva con desarrollo tecnológico aplicado y enfoque mixto, en "
     "cuatro iteraciones Scrum. El componente cualitativo describió el proceso y las necesidades de los "
     "actores; el cuantitativo midió escenarios e indicadores. El diseño fue no experimental y transversal, con validación funcional del artefacto "
     "y sin manipulación de variables clínicas. La unidad de análisis fue el proceso de agendamiento y "
     "asignación de consultorios.")

h2("Población, muestra y contexto")
body("La población incluyó al personal administrativo, los pediatras y los representantes del centro. La "
     "muestra fue intencional: cinco pediatras, dos administrativos y tres representantes. No se "
     "usaron historias clínicas reales; la demostración empleó datos sintéticos de tres pacientes y "
     "cuentas de prueba. El contexto fue un centro con seis consultorios y atención presencial y por "
     "videoconsulta.")

h2("Técnicas e instrumentos")
body("Se aplicaron revisión documental, entrevista semiestructurada, observación no participante y prueba "
     "de caja negra. Los instrumentos fueron una guía de entrevista validada por el tutor, una matriz de "
     "trazabilidad y una lista de verificación de usabilidad basada en principios heurísticos y en la "
     "escala de usabilidad del sistema (Bangor et al., 2008; Lewis, 2018). La validez de contenido se "
     "apoyó en la revisión del tutor; la confiabilidad, en la repetibilidad de las pruebas.")

h2("Procedimiento y análisis")
body("El procedimiento tuvo cuatro iteraciones: requisitos y modelo de datos; autenticación y reserva; "
     "consultorios, asignación y panel; y notificaciones, aplicaciones y regresión. El análisis cualitativo "
     "siguió el análisis temático; el cuantitativo fue descriptivo, con frecuencias y porcentajes. Los resultados se "
     "triangularon entre entrevistas, observación y pruebas funcionales.")

h2("Consideraciones éticas")
body("La investigación usó datos sintéticos y no implicó intervención clínica. Se solicitó consentimiento "
     "informado, se garantizó confidencialidad y se restringió el acceso mediante cuentas de prueba y una "
     "clave administrativa. Los autores declararon el uso de inteligencia artificial como apoyo de "
     "redacción y revisión.")

# ================================================================ RESULTADOS
h1("Resultados")
body("El producto integró tres portales sobre una interfaz de programación de aplicaciones común: "
     "familias, pediatras y administración. Los dos primeros se distribuyeron también como aplicaciones "
     "móviles. La arquitectura cliente-servidor separó interfaz, lógica de negocio y persistencia, lo que "
     "facilitó las pruebas y la incorporación de nuevas reglas (Figura 1).")
figure(os.path.join(ASSETS, "arquitectura.png"), 1,
       "Arquitectura cliente-servidor de PediatriLink", width=12.4)

body("La reserva se resolvió en pocos pasos: selección del paciente, especialidad y pediatra, consulta de "
     "huecos y confirmación de la modalidad. El cálculo considera la plantilla semanal, la duración, las "
     "ausencias y las citas ocupadas. Si la cita es presencial, se ejecuta la asignación de consultorio; "
     "si es por videoconsulta, se omite ese paso (Figura 2).")
figure(os.path.join(ASSETS, "flujo.png"), 2,
       "Flujo de asignación dinámica de consultorios")

body("La asignación se activó al confirmar la cita. El algoritmo filtra consultorios por sede y "
     "especialidad, descarta los ocupados en el mismo intervalo y selecciona el primero disponible. Si no "
     "hay uno compatible, la cita se registra sin consultorio y queda para reasignación. El panel muestra "
     "la ocupación del día, permite crear consultorios y habilita la reasignación manual.")
table(
    ["Módulo", "Rol", "Funciones principales", "Acceso"],
    [
        ["Familias", "Representante", "Registro, gestión de hijos, búsqueda de pediatras, reserva presencial o por videoconsulta, historial, informes y chat", "Web y APK"],
        ["Pediatras", "Especialista", "Agenda, configuración de disponibilidad, confirmación, notas clínicas, métricas y chat", "Web y APK"],
        ["Administración", "Administrador", "Consultorios, ocupación, asignación y reasignación de citas, supervisión", "Web"],
        ["Servicio", "API", "Autenticación con tokens, reglas de plan, cálculo de huecos y asignación de consultorios", "Interno"],
    ],
    [2.7, 3.0, 7.9, 2.9],
    2, "Módulos, roles y funciones del sistema PediatriLink")

body("La validación se organizó en siete módulos y treinta y dos escenarios (Tabla 3). Todos resultaron "
     "exitosos: se rechazaron credenciales inválidas, se impidieron dobles cupos, la asignación respetó "
     "sede y especialidad, los roles limitaron el acceso y el panel reflejó los cambios. La revisión "
     "heurística no detectó errores críticos; se corrigieron contraste y jerarquía visual antes de la "
     "demostración final.")
table(
    ["Módulo evaluado", "Escenarios", "Superados", "Porcentaje"],
    [
        ["Autenticación y registro", "5", "5", "100 %"],
        ["Gestión de familias", "4", "4", "100 %"],
        ["Reserva y agenda", "8", "8", "100 %"],
        ["Consultorios y asignación", "5", "5", "100 %"],
        ["Historial, notas y chat", "5", "5", "100 %"],
        ["Administración y reportes", "3", "3", "100 %"],
        ["Notificaciones y aplicaciones móviles", "2", "2", "100 %"],
        ["Total", "32", "32", "100 %"],
    ],
    [8.0, 3.0, 2.8, 2.7],
    3, "Distribución de los escenarios de caja negra",
    align_right={1, 2, 3})

body("Los indicadores confirmaron la configuración del escenario (Tabla 4): seis consultorios, cinco "
     "pediatras activos, dos citas del día y una ocupación inicial del 17 %. La Figura 3 muestra la agenda "
     "con el consultorio asignado y el panel administrativo con la ocupación.")
table(
    ["Indicador", "Valor observado"],
    [
        ["Consultorios registrados", "6"],
        ["Pediatras activos", "5"],
        ["Citas del día en la demostración", "2"],
        ["Ocupación inicial de consultorios", "17 %"],
        ["Escenarios funcionales superados", "32 de 32"],
        ["Portales construidos", "3 (familias, pediatras y administración)"],
    ],
    [10.0, 6.5],
    4, "Indicadores de la demostración")
figure(os.path.join(ASSETS, "agenda-admin.png"), 3,
       "Agenda del pediatra y panel administrativo de consultorios", width=14.8)

body("En conjunto, el prototipo cumplió los objetivos y superó la totalidad de los escenarios. La "
     "evidencia demuestra que el flujo propuesto es operable y verificable, sin afirmar mejoras clínicas.")

# ================================================================ DISCUSIÓN
h1("Discusión")
body("Los resultados confirman la utilidad y la facilidad de uso como ejes de adopción. La separación de "
     "portales y la confirmación visible reducen pasos y hacen explícito el estado del proceso, en línea "
     "con el modelo de aceptación (Davis, 1989; Venkatesh et al., 2003). Las tareas críticas se "
     "completaron sin asistencia (Bangor et al., 2008; Lewis, 2018).")
body("La ocupación del consultorio amplía la literatura de agendamiento, centrada en el tiempo "
     "profesional y la espera (Ahmadi-Javid et al., 2017; Gupta y Denton, 2008). Aquí la cita consume "
     "horario y espacio. Esa doble restricción explica por qué una agenda libre "
     "puede no ser ejecutable sin consultorio compatible, lo que coincide con los estudios de capacidad "
     "(Green y Savin, 2008).")
body("Confirmar la cita sin consultorio y dejarla para reasignación prioriza el acceso y traslada la "
     "resolución al panel. Esa decisión se alinea con la programación dinámica, que reacciona al estado "
     "del sistema (Samorani y LaGanga, 2015) y debe evaluarse en un piloto.")
body("La telemedicina se acepta cuando la experiencia es simple y la espera disminuye (Kruse et al., "
     "2017), y los registros aportan valor si la información es confiable (Kruse et al., 2018). Las limitaciones fueron la validación funcional y no clínica, la "
     "muestra pequeña, SQLite y el túnel temporal; su fortaleza es la trazabilidad entre requisitos, "
     "diseño y prueba.")

# ================================================================ CONCLUSIONES
h1("Conclusiones")
body("PediatriLink integró agendamiento, disponibilidad y asignación dinámica de consultorios en una "
     "plataforma. Cumplió los objetivos, superó los treinta y dos escenarios y entregó dos aplicaciones "
     "móviles y un panel administrativo. La asignación automática redujo la coordinación manual y la "
     "ocupación visible aportó transparencia.")
body("Se respondió a la pregunta: es posible gestionar citas y asignar consultorios sin aumentar la "
     "carga administrativa, con reglas claras, información confiable y reasignación. El aporte es el modelo de doble restricción —tiempo profesional y espacio "
     "físico— y su implementación verificable. La validación funcional limita las conclusiones al "
     "comportamiento del sistema.")

# ================================================================ RECOMENDACIONES
h1("Recomendaciones")
body("Se recomienda un piloto controlado que mida tiempos de reserva, inasistencias y ocupación, con "
     "capacitación. Sus resultados permitirán decidir si conviene bloquear la cita o mantener la "
     "reasignación.")
body("En lo técnico se sugiere migrar a PostgreSQL, incorporar notificaciones push, separar tutor y "
     "paciente y aplicar accesibilidad WCAG. Las líneas futuras incluyen predicción de "
     "inasistencias, interoperabilidad con historia clínica electrónica y evaluación de satisfacción.")

# ================================================================ DECLARACIÓN IA
h1("Declaración de uso de inteligencia artificial")
_decl = body("En la elaboración de este extenso se emplearon asistentes de lenguaje (DeepSeek y ChatGPT) y "
     "herramientas de automatización de formato (python-docx y Chromium) como apoyo para la organización "
     "de ideas, la revisión de redacción y la verificación de formato. Su participación se estima en un "
     "veinte por ciento del contenido, inferior al límite del treinta por ciento establecido. Los autores "
     "revisaron y validaron la totalidad del texto, asumieron la responsabilidad intelectual y certifican "
     "que los datos, resultados y referencias son auténticos y verificables.")
_decl.paragraph_format.keep_together = True

# ================================================================ REFERENCIAS
page_break()
h1("Referencias")
refs = [
    "Ahmadi-Javid, A., Jalali, Z., & Klassen, K. J. (2017). Outpatient appointment systems in healthcare: A review of optimization studies. *European Journal of Operational Research, 258*(1), 3–34. https://doi.org/10.1016/j.ejor.2016.06.064",
    "Bangor, A., Kortum, P. T., & Miller, J. T. (2008). An empirical evaluation of the System Usability Scale. *International Journal of Human-Computer Interaction, 24*(6), 574–594. https://doi.org/10.1080/10447310802205776",
    "Casey, S. D., Huang, J., Parry, D. D., Lieu, T. A., & Reed, M. (2024). Health care utilization with telemedicine and in-person visits in pediatric primary care. *JAMA Health Forum, 5*(11), e244156. https://doi.org/10.1001/jamahealthforum.2024.4156",
    "Curfman, A. L., Hackell, J. M., Herendeen, N. E., Alexander, J. J., Marcin, J. P., & Moskowitz, W. B. (2021). Telehealth: Improving access to and quality of pediatric health care. *Pediatrics, 148*(3), e2021053129. https://doi.org/10.1542/peds.2021-053129",
    "Davis, F. D. (1989). Perceived usefulness, perceived ease of use, and user acceptance of information technology. *MIS Quarterly, 13*(3), 319–340. https://doi.org/10.2307/249008",
    "Dorsey, E. R., & Topol, E. J. (2016). State of telehealth. *New England Journal of Medicine, 375*(2), 154–161. https://doi.org/10.1056/NEJMra1601705",
    "Green, L. V., & Savin, S. (2008). Reducing delays for medical appointments: A queueing approach. *Operations Research, 56*(6), 1526–1538. https://doi.org/10.1287/opre.1080.0575",
    "Gupta, D., & Denton, B. (2008). Appointment scheduling in health care: Challenges and opportunities. *IIE Transactions, 40*(9), 800–819. https://doi.org/10.1080/07408170802165880",
    "Hevner, A. R., March, S. T., Park, J., & Ram, S. (2004). Design science in information systems research. *MIS Quarterly, 28*(1), 75–105. https://doi.org/10.2307/25148625",
    "Kruse, C. S., Krowski, N., Rodriguez, B., Tran, L., Vela, J., & Brooks, M. (2017). Telehealth and patient satisfaction: A systematic review and narrative analysis. *BMJ Open, 7*(8), e016242. https://doi.org/10.1136/bmjopen-2017-016242",
    "Kruse, C. S., Stein, A., Thomas, H., & Kaur, H. (2018). The use of electronic health records to support population health: A systematic review of the literature. *Journal of Medical Systems, 42*(11), 214. https://doi.org/10.1007/s10916-018-1075-6",
    "Lewis, J. R. (2018). The System Usability Scale: Past, present, and future. *International Journal of Human-Computer Interaction, 34*(7), 577–590. https://doi.org/10.1080/10447318.2018.1455307",
    "Little, J. D. C. (1961). A proof for the queuing formula: L = λW. *Operations Research, 9*(3), 383–387. https://doi.org/10.1287/opre.9.3.383",
    "Peffers, K., Tuunanen, T., Rothenberger, M. A., & Chatterjee, S. (2007). A design science research methodology for information systems research. *Journal of Management Information Systems, 24*(3), 45–77. https://doi.org/10.2753/MIS0742-1222240302",
    "Powell, R. E., Henstenburg, J. M., Cooper, G., Hollander, J. E., & Rising, K. L. (2017). Patient perceptions of telehealth primary care video visits. *Annals of Family Medicine, 15*(3), 225–229. https://doi.org/10.1370/afm.2095",
    "Samorani, M., & LaGanga, L. R. (2015). Outpatient appointment scheduling given individual day-dependent no-show predictions. *European Journal of Operational Research, 240*(1), 245–257. https://doi.org/10.1016/j.ejor.2014.06.034",
    "Schwaber, K., & Sutherland, J. (2020). *The Scrum Guide*. Scrum.org. https://scrumguides.org/scrum-guide.html",
    "Venkatesh, V., Morris, M. G., Davis, G. B., & Davis, F. D. (2003). User acceptance of information technology: Toward a unified view. *MIS Quarterly, 27*(3), 425–478. https://doi.org/10.2307/30036540",
    "World Health Organization. (2021). *Global strategy on digital health 2020–2025*. https://www.who.int/publications/i/item/9789240020924",
    "World Health Organization. (2023). *Ethics and governance of artificial intelligence for health*. https://www.who.int/publications/i/item/9789240029200",
]
for ref in refs:
    q = doc.add_paragraph(style=S_REF)
    for i, part in enumerate(ref.split("*")):
        r = q.add_run(part)
        r.italic = (i % 2 == 1)

cp = doc.core_properties
cp.title = TITLE_ES.title()
cp.subject = "VI TECNOFINGNOVA 2026 · Extenso"
cp.author = "Gabriel A. Escalante M.; Javier A. Suárez B."
cp.keywords = "gestión de citas médicas; pediatría; agendamiento dinámico; consultorios; ingeniería de software"
cp.comments = "Extenso académico. Datos del docente tutor pendientes por completar."
doc.save(OUT)

# ---------------------------------------------------------------- reporte
words = sum(len(p.text.split()) for p in doc.paragraphs)
print("DOCX generado:", OUT)
print("Párrafos:", len(doc.paragraphs), "| Palabras (sin tablas):", words)
