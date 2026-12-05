import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ScrollText, ShieldCheck } from "lucide-react";
import { TERMS_VERSION } from "@/lib/validators";

export default function Legal() {
  const location = useLocation();
  const initial = location.hash === "#privacidad" ? "privacidad" : "terminos";

  useEffect(() => {
    document.title = "Términos y Privacidad · MILI";
  }, []);

  return (
    <div className="container mx-auto max-w-4xl px-4 py-8">
      <Button asChild variant="ghost" size="sm" className="mb-4">
        <Link to="/">
          <ArrowLeft className="h-4 w-4 mr-1" />
          Volver al menú principal
        </Link>
      </Button>
      <header className="mb-6">
        <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground">
          Aviso legal
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Términos y condiciones de uso y aviso de privacidad de MILI.
        </p>
        <p className="mt-2 rounded-lg border bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
          Cambio de nombre (diciembre 2026): el servicio antes llamado CareCentral ahora se llama MILI.
          El responsable, las condiciones y el tratamiento de tus datos no cambian.
        </p>
      </header>

      <Card>
        <CardContent className="p-0">
          <Tabs defaultValue={initial} className="w-full">
            <TabsList className="grid w-full grid-cols-2 rounded-b-none">
              <TabsTrigger value="terminos" className="gap-2">
                <ScrollText className="h-4 w-4" /> Términos y condiciones
              </TabsTrigger>
              <TabsTrigger value="privacidad" className="gap-2">
                <ShieldCheck className="h-4 w-4" /> Aviso de privacidad
              </TabsTrigger>
            </TabsList>

            <TabsContent value="terminos" className="prose prose-sm max-w-none p-6 text-foreground">
              <h2>Términos y condiciones de uso</h2>
              <p className="text-muted-foreground">Última actualización: 5 de diciembre de 2026 · Versión {TERMS_VERSION}</p>

              <h3>1. Aceptación</h3>
              <p>
                Para continuar utilizando MILI debes aceptar expresamente esta versión desde
                la pantalla de aceptación. También se requiere una nueva aceptación si ya habías
                aceptado los términos de CareCentral. Si no estás de acuerdo, puedes cerrar sesión sin aceptar.
              </p>

              <h3>2. Descripción del servicio</h3>
              <p>
                MILI es una plataforma digital para la gestión de tu expediente médico
                personal, recordatorios, citas, recetas y trámites de solicitudes a aseguradoras.
                MILI <strong>no presta servicios médicos</strong> ni sustituye la consulta
                con un profesional de la salud.
              </p>

              <h3>3. Cuenta de usuario</h3>
              <p>
                Eres responsable de la veracidad de tus datos y de mantener la confidencialidad
                de tus credenciales de acceso. Cualquier actividad realizada desde tu cuenta se
                presume hecha por ti.
              </p>

              <h3>4. Uso permitido</h3>
              <ul>
                <li>Solo cargar información y documentos propios o autorizados.</li>
                <li>No usar la plataforma para fines ilícitos o fraudulentos.</li>
                <li>No interferir con la seguridad ni la operación del servicio.</li>
              </ul>

              <h3>5. Suscripciones y pagos</h3>
              <p>
                Algunos planes y paquetes son de pago. Los precios, beneficios y vigencia se
                muestran en la sección de Planes. Las renovaciones son automáticas hasta que el
                usuario las cancele desde su perfil.
              </p>

              <h3>6. Propiedad intelectual</h3>
              <p>
                La marca, el software y los contenidos de MILI son propiedad de sus
                titulares. Los datos clínicos que cargas siguen siendo tuyos.
              </p>

              <h3>7. Limitación de responsabilidad</h3>
              <p>
                MILI no se hace responsable por decisiones clínicas tomadas con base en la
                información mostrada, ni por la disponibilidad continua del servicio.
              </p>

              <h3>8. Modificaciones</h3>
              <p>
                Podemos actualizar estos términos. Notificaremos los cambios relevantes dentro de
                la aplicación.
              </p>

              <h3>9. Contacto</h3>
              <p>
                Para dudas sobre estos términos: <a href="mailto:legal@carcentral.app">legal@carcentral.app</a>
              </p>
            </TabsContent>

            <TabsContent value="privacidad" className="prose prose-sm max-w-none p-6 text-foreground">
              <h2>Aviso de privacidad</h2>
              <p className="text-muted-foreground">Última actualización: abril 2026</p>

              <h3>1. Responsable</h3>
              <p>
                MILI es responsable del tratamiento de los datos personales que nos
                proporcionas al usar la plataforma.
              </p>

              <h3>2. Datos que recabamos</h3>
              <ul>
                <li>Datos de identificación: nombre, correo, fotografía de perfil.</li>
                <li>Datos clínicos: expediente, recetas, estudios, signos vitales, citas.</li>
                <li>Datos de pago: gestionados por nuestros procesadores certificados.</li>
                <li>Datos técnicos: dispositivo, navegador, registros de acceso.</li>
              </ul>

              <h3>3. Finalidades</h3>
              <ul>
                <li>Brindar y mejorar el servicio de gestión médica personal.</li>
                <li>Recordatorios de medicamentos y citas.</li>
                <li>Procesar solicitudes a aseguradoras cuando lo solicites.</li>
                <li>Cumplir obligaciones legales aplicables.</li>
              </ul>

              <h3>4. Compartición de datos</h3>
              <p>
                Solo compartimos tus datos con terceros cuando: (a) tú lo autorizas
                explícitamente — por ejemplo al asignar un médico o broker —, (b) lo exige una
                autoridad competente, o (c) son proveedores tecnológicos sujetos a confidencialidad
                (almacenamiento en la nube, procesador de pagos).
              </p>

              <h3>5. Derechos ARCO</h3>
              <p>
                Puedes <strong>Acceder, Rectificar, Cancelar u Oponerte</strong> al tratamiento de
                tus datos en cualquier momento desde tu perfil o escribiendo a{" "}
                <a href="mailto:privacidad@carcentral.app">privacidad@carcentral.app</a>.
              </p>

              <h3>6. Seguridad</h3>
              <p>
                Aplicamos medidas técnicas y organizativas para proteger tu información: cifrado
                en tránsito y en reposo, control de accesos por rol, y registros de auditoría.
              </p>

              <h3>7. Conservación</h3>
              <p>
                Conservamos tus datos mientras tu cuenta esté activa. Tras la cancelación, los
                datos se eliminan en un plazo razonable salvo que la ley exija conservarlos.
              </p>

              <h3>8. Cambios al aviso</h3>
              <p>
                Publicaremos cualquier cambio en esta misma página y, cuando sea relevante, te
                avisaremos en la aplicación.
              </p>

              <h3>9. Proveedores de IA</h3>
              <p>
                Por defecto, todas las funciones de inteligencia artificial de MILI se
                procesan a través de <strong>Lovable AI</strong> (proveedor interno con Google
                Gemini) bajo acuerdos de confidencialidad.
              </p>
              <p>
                Algunas funciones puramente educativas —como el <strong>Glosario educativo</strong>
                y opcionalmente el <strong>Coach de actividad</strong>— pueden configurarse para
                usar proveedores externos: <strong>ApiFreeLLM</strong> (gratuito),
                <strong> Google Gemini</strong> (con API key propia del operador de MILI),
                <strong> Mistral AI</strong> (servidores en Francia/UE, con API key propia) o
                <strong> Anthropic Claude</strong> (servidores en EE. UU., con API key propia).
                En cualquiera de estos casos:
              </p>
              <ul>
                <li>Los prompts se <strong>sanitizan</strong> antes de salir: se remueven CURP,
                RFC, correo, teléfono, direcciones, fechas y números largos.</li>
                <li>Nunca se envían nombres de patologías específicas ni datos identificables del
                paciente al proveedor externo.</li>
                <li>Requiere tu <strong>consentimiento explícito</strong> por función desde{" "}
                <Link to="/mis-datos-ia" className="underline">Mis datos y IA</Link>. Puedes
                revocarlo en cualquier momento y la función volverá a usar Lovable AI de inmediato.</li>
                <li>Si el consentimiento no está activo, o si el kill switch de administración
                está encendido, ningún dato tuyo sale a proveedores externos.</li>
                <li>Cuando el operador activa Gemini, Mistral o Claude con su propia API key (BYOK),
                la relación contractual y la responsabilidad del tratamiento de datos con ese
                proveedor recae en el operador de MILI, no en Lovable.</li>
              </ul>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}