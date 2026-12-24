import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { AUTHOR_LINKEDIN, AUTHOR_NAME, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = { title: "Política de privacidad", alternates: { canonical: "/privacidad" } };

export default function PrivacidadPage() {
  return (
    <LegalPage title="Política de privacidad" updated="24 de diciembre de 2026">
      <p>
        Esta política explica cómo {SITE_NAME} trata los datos personales, conforme a la Ley 1581 de 2012 (Habeas Data)
        y sus decretos reglamentarios.
      </p>
      <h2>Responsable</h2>
      <p>
        {AUTHOR_NAME}, como proyecto de portafolio. Canal de contacto para consultas y reclamos:{" "}
        <a href={AUTHOR_LINKEDIN} className="font-bold underline underline-offset-4">
          LinkedIn
        </a>
        .
      </p>
      <h2>Datos de los vendedores</h2>
      <ul>
        <li>Nombre, correo y contraseña (la contraseña se guarda cifrada por Supabase Auth).</li>
        <li>Datos de la tienda: nombre, descripción, ciudad, número de WhatsApp, logo, banner y productos.</li>
        <li>Ventas y pedidos de la tienda.</li>
        <li>El correo del vendedor también se usa para avisarle de pedidos nuevos; puede apagarlo en “Mi tienda”.</li>
        <li>
          Integraciones que el vendedor configure (direcciones de webhooks y claves de API). Por ellas, los datos de sus
          pedidos y productos salen hacia las herramientas que él elija.
        </li>
        <li>
          Si conecta Wompi para cobrar: sus llaves, guardadas cifradas, y el valor, la fecha, el estado y el número de
          transacción de cada pago.
        </li>
        <li>
          Si usa “Llenar los datos con la foto”: la foto principal del producto y los nombres de sus categorías se
          envían a Anthropic para proponer los textos. Pasa solo cuando toca ese botón. Guardamos lo que se propuso y si
          lo dejó igual, para saber qué tan bien funciona.
        </li>
      </ul>
      <p>
        Finalidad: crear y mostrar la tienda, permitir que los clientes hagan pedidos y mostrar estadísticas al
        vendedor. El número de WhatsApp y los datos de la tienda son públicos por diseño. Al registrarse, el vendedor
        autoriza este tratamiento.
      </p>
      <h2>Datos de los clientes</h2>
      <p>
        Los clientes no se registran y no guardamos su nombre ni su teléfono. El nombre y la nota del pedido solo se
        escriben en el mensaje de WhatsApp que el cliente envía; no llegan a nuestra base de datos. Del pedido guardamos
        un código, los productos, el total, el cupón, si es a domicilio o para recoger, la zona del domicilio y el
        identificador aleatorio del navegador, para que la tienda lo gestione y para evitar abusos.
      </p>
      <p>
        Si la tienda envía un link de pago, el cliente paga en la página de Wompi, con la política de datos de Wompi.{" "}
        {SITE_NAME} no recibe los datos de su tarjeta ni de su cuenta.
      </p>
      <h2>Analítica y almacenamiento en el navegador</h2>
      <ul>
        <li>
          Usamos un identificador aleatorio guardado en el navegador (localStorage) para contar visitas sin duplicarlas.
          No guardamos la dirección IP ni datos que identifiquen a la persona.
        </li>
        <li>El carrito se guarda en el navegador de cada cliente.</li>
        <li>Los vendedores usan cookies de sesión para mantener la cuenta abierta.</li>
      </ul>
      <h2>Cuánto tiempo guardamos los datos</h2>
      <ul>
        <li>Visitas: 90 días.</li>
        <li>Pedidos entregados o cancelados: 12 meses. Las ventas de la tienda se conservan sin datos del cliente.</li>
        <li>Historial de envíos a otras herramientas y de avisos por correo: 30 días.</li>
        <li>Reportes de tiendas: 90 días después de recibidos, si ya se revisaron. No guardamos quién los envía.</li>
        <li>
          Sugerencias hechas con la foto: 90 días. Anthropic conserva lo que recibe según su propia política, hasta 30
          días en condiciones normales.
        </li>
      </ul>
      <h2>Derechos</h2>
      <p>
        Puedes conocer, actualizar, rectificar y pedir la eliminación de tus datos, y revocar la autorización. El
        vendedor puede editar su tienda y eliminar su cuenta desde el panel, en “Cuenta”: se borran la tienda, sus
        productos, fotos, pedidos, ventas y estadísticas. También puede pedirlo por el canal de contacto.
      </p>
      <h2>Encargados</h2>
      <p>
        Los datos se alojan en Supabase (base de datos, autenticación y fotos) y el sitio en Vercel. Los correos a los
        vendedores se envían con Resend. Las sugerencias con la foto las genera Anthropic, fuera de Colombia.
      </p>
    </LegalPage>
  );
}
