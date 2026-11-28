# Caso de ejemplo — Crisis de asma leve en una paciente pediátrica

Guion completo para probar las dos apps de principio a fin. Sirve como demo y
como caso de prueba manual del enfoque pediátrico.

**Contraseña para todas las cuentas:** `demo1234`

| Papel | Cuenta | Plan | App |
|---|---|---|---|
| Familia | `ana.lopez@correo.es` — Lucía López Prieto (8 años), tutora Ana López | Completo | Familias |
| Pediatra | `marco.navarro@clinicademo.es` — Dr. Marco Navarro Serra (Neumología pediátrica) | Completo | Pediatras |

---

## Historia clínica

Lucía, 8 años, con **asma leve** diagnosticada y alergia a la penicilina. Acude
por **tos seca y sibilancias** desde hace tres días, después de un catarro.
No tiene fiebre. La madre refiere despertares nocturnos y que la niña se cansa
al subir escaleras.

Constantes en casa: temperatura 36,8 °C, saturación 97 %, frecuencia
respiratoria normal. Sin dificultad respiratoria en reposo.

Sospecha: **crisis asmática leve**. Se indica videoconsulta con neumología
pediátrica para ajustar el tratamiento y revisar la técnica del inhalador.

---

## Guion en el Portal de Familias

1. Abre **MediCitas Familias** y pulsa **Entrar** en la cuenta de Lucía dentro de
   *Cuentas de prueba*.
2. En **Buscar pediatra**, filtra por especialidad **Neumología pediátrica**.
3. Abre la ficha del **Dr. Marco Navarro Serra**.
4. Elige un día y una hora disponibles y selecciona **Videoconsulta**.
5. En *Motivo de la consulta* escribe:

   > Lucía, 8 años, asma leve. Tos seca y sibilancias desde hace 3 días tras un
   > catarro. Sin fiebre, saturación 97 %. Se cansa al subir escaleras y tiene
   > despertares nocturnos.

6. Pulsa **Reservar**. La cita queda en estado **Pendiente**.

**Resultado esperado:** la cita aparece en *Inicio* y en *Mis citas*, y al
pediatra le llega una notificación de nueva solicitud.

---

## Guion en el Portal del Pediatra

1. Abre **MediCitas Pediatras** y pulsa **Entrar** en la cuenta del
   **Dr. Marco Navarro Serra**.
2. En **Agenda → Pendientes**, abre la solicitud de Lucía y pulsa **Confirmar**.
3. (Opcional) En **Mensajes**, responde a la familia:

   > Hola Ana, revisamos la técnica del inhalador en la videoconsulta. Si aparece
   > dificultad para respirar o fiebre alta, acude a urgencias.

4. Tras la consulta, pulsa **Completar** y luego **Notas** para registrar el
   informe:

   - **Diagnóstico:** Crisis asmática leve desencadenada por infección viral.
   - **Receta:** Salbutamol 100 µg, 2 pulsaciones cada 6 h si precisa, durante
     5 días. Prednisolona 3 días según pauta. Revisar técnica del inhalador.
   - **Nota privada:** Control en 2 semanas. Si saturación < 92 % o dificultad
     respiratoria, derivar a urgencias.

5. Guarda las notas.

**Resultado esperado:** la cita pasa a **Completada** y la familia recibe una
notificación con el informe.

---

## Cierre del caso (familia)

1. Vuelve al Portal de Familias → **Mis citas → Históricas**.
2. Abre la cita completada: aparece el bloque **Informe del pediatra** con
   diagnóstico y receta.
3. Deja una reseña de 5 estrellas:

   > Explicó muy bien la técnica del inhalador y nos dejó tranquilos.

**Resultado esperado:** la reseña se suma a la valoración del Dr. Navarro y se
ve en su ficha pública.

---

## Variante con plan Básico

Para comprobar las diferencias de plan:

| Papel | Cuenta | Plan |
|---|---|---|
| Familia | `carlos.mendez@correo.es` — Hugo Méndez Gil (4 años) | Básico |
| Pediatra | `sofia.delgado@clinicademo.es` — Dra. Sofía Delgado Lara (Pediatría general) | Básico |

- La familia de Hugo solo puede reservar con **7 días** de antelación y **2 citas
  activas**; no tiene videoconsulta, chat ni reseñas.
- Al abrir la ficha de Hugo, la pediatra ve sus datos básicos y el motivo, pero
  **no** su historial médico (aparece la etiqueta *Familia con perfil básico*).
- La agenda de Sofía usa huecos de **60 minutos** y un máximo de **3 citas/día**.

---

## Reiniciar la demo

Si quieres volver al estado inicial (citas, notas y reseñas de ejemplo):

```bash
npm run reset
```

Credenciales completas de todos los perfiles: ver `README.md` o la sección
**Cuentas de prueba** de cada pantalla de acceso.
