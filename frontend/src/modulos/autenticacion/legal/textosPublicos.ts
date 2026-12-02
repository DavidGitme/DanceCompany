/*
 * BORRADOR PARA REVISIÓN — no es asesoría legal ni un texto aprobado.
 * Aviso legal y Política de Tratamiento de Datos Personales para las páginas públicas
 * /aviso-legal y /politica-de-privacidad. Base: Ley 1581 de 2012 y Decreto 1377 de 2013
 * (compilado en el Decreto 1074 de 2015). Debe revisarlo y aprobarlo la academia y,
 * idealmente, un abogado. Lo que está entre [PENDIENTE: ...] falta confirmarlo.
 *
 * Estos textos son aparte de TERMINOS (textosLegales.ts) para no obligar a las cuentas
 * a volver a aceptar los términos de la plataforma.
 */
import { CONTACTO } from "@/nucleo/contacto"
import type { SeccionLegal } from "./textosLegales"

export const VIGENCIA_TEXTOS_PUBLICOS = "2 de diciembre de 2026"

const contacto = `correo ${CONTACTO.correo} o WhatsApp ${CONTACTO.telefonoVisible}`

export const AVISO_LEGAL: SeccionLegal[] = [
  {
    titulo: "1. Titular del sitio",
    parrafos: [
      `Este sitio pertenece a ${CONTACTO.responsable}, que opera la academia ${CONTACTO.nombre}.`,
      "NIT: [PENDIENTE: NIT]. Domicilio: [PENDIENTE: dirección de notificaciones], Antioquia, Colombia.",
      `Contacto: ${contacto}.`,
    ],
  },
  {
    titulo: "2. Uso del sitio",
    parrafos: [
      "El sitio informa sobre las clases, planes, horarios, sedes y alquiler de aulas de la academia, y permite hacer preinscripciones y solicitudes. Al usarlo te comprometes a dar información verdadera y a no usarlo para fines ilegales, para enviar contenido no solicitado o para afectar su funcionamiento.",
      "Los precios, horarios y cupos pueden cambiar. La información confirmada es la que te dé la academia al formalizar la matrícula en la sede.",
    ],
  },
  {
    titulo: "3. Propiedad intelectual",
    parrafos: [
      "La marca, el logo, los textos y el diseño del sitio son de la academia o se usan con autorización. No puedes copiarlos para uso comercial sin permiso. Algunas fotos son de bancos de imágenes con licencia libre (Unsplash) mientras se publican fotos propias.",
    ],
  },
  {
    titulo: "4. Enlaces a otros sitios",
    parrafos: [
      "El sitio enlaza a WhatsApp, Instagram, Facebook y Google Maps. Esos servicios tienen sus propias condiciones y políticas de privacidad, que no controla la academia.",
    ],
  },
  {
    titulo: "5. Datos personales",
    parrafos: [
      "El tratamiento de tus datos se rige por la Política de Tratamiento de Datos Personales publicada en /politica-de-privacidad.",
    ],
  },
  {
    titulo: "6. Ley aplicable",
    parrafos: [
      "Este aviso se rige por las leyes de la República de Colombia.",
      `Vigente desde el ${VIGENCIA_TEXTOS_PUBLICOS}.`,
    ],
  },
]

export const POLITICA_DATOS: SeccionLegal[] = [
  {
    titulo: "1. Responsable del tratamiento",
    parrafos: [
      `${CONTACTO.responsable} (academia ${CONTACTO.nombre}), NIT [PENDIENTE: NIT], domicilio [PENDIENTE: dirección de notificaciones], Antioquia, Colombia.`,
      `Canal de atención de datos personales: ${contacto}.`,
    ],
  },
  {
    titulo: "2. Datos que tratamos",
    parrafos: [
      "Preinscripción y matrícula: nombre, tipo y número de documento, fecha de nacimiento, teléfono, correo, sede, estilo, experiencia y, si eres menor de edad, los datos de tu acudiente. Alquiler de aulas: nombre, contacto, fecha, número de personas y mensaje.",
      "Estudiantes e instructores: además, grupos, horarios, asistencia, matrículas, pagos y foto de perfil si la subes.",
      "Navegación: medimos visitas de forma anónima, sin cookies y sin identificarte (Vercel Web Analytics).",
    ],
  },
  {
    titulo: "3. Para qué los usamos",
    parrafos: [
      "Responder tus mensajes y solicitudes; gestionar preinscripciones, matrículas, grupos, horarios y pagos; enviarte información de la academia relacionada con tus clases; atender el alquiler de aulas; mejorar el sitio con estadísticas anónimas; y cumplir obligaciones legales y contables.",
      "No vendemos tus datos ni los usamos para publicidad de terceros.",
    ],
  },
  {
    titulo: "4. Menores de edad",
    parrafos: [
      "Los datos de niñas, niños y adolescentes se tratan respetando su interés superior y sus derechos fundamentales, con autorización de su representante legal o acudiente, y solo para las finalidades de la academia.",
    ],
  },
  {
    titulo: "5. Tus derechos",
    parrafos: [
      "Como titular puedes: conocer, actualizar y rectificar tus datos; pedir prueba de la autorización que diste; ser informado sobre el uso de tus datos; revocar la autorización o pedir que se supriman cuando no haya un deber legal o contractual de conservarlos; acceder gratis a tus datos; y presentar quejas ante la Superintendencia de Industria y Comercio (SIC) después de haber hecho tu consulta o reclamo a la academia.",
    ],
  },
  {
    titulo: "6. Cómo ejercerlos",
    parrafos: [
      `Escríbenos por ${contacto} con tu nombre, documento, lo que pides y un medio para responderte.`,
      "Consultas: te respondemos en máximo 10 días hábiles (prorrogables 5 días hábiles más, avisándote el motivo). Reclamos (corregir, actualizar, suprimir o revocar): máximo 15 días hábiles (prorrogables 8 más, avisándote el motivo). Si el reclamo está incompleto te pediremos completarlo en los 5 días siguientes.",
    ],
  },
  {
    titulo: "7. Quién más accede a tus datos",
    parrafos: [
      "Usamos proveedores que alojan la información por encargo de la academia, entre ellos Vercel (sitio y servidor) y Neon (base de datos), que pueden guardarla fuera de Colombia con medidas de seguridad. Solo la tratan para prestar ese servicio.",
    ],
  },
  {
    titulo: "8. Seguridad y conservación",
    parrafos: [
      "Las contraseñas se guardan cifradas (Argon2), la información viaja cifrada (HTTPS) y cada rol solo ve lo que le corresponde. Conservamos los datos mientras dure tu relación con la academia y el tiempo que exijan las normas contables y legales.",
    ],
  },
  {
    titulo: "9. Cambios y vigencia",
    parrafos: [
      `Esta política rige desde el ${VIGENCIA_TEXTOS_PUBLICOS}. Si cambia de forma importante, lo publicaremos aquí antes de aplicarlo.`,
    ],
  },
]
