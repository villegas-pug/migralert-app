from django.core.management.base import BaseCommand
from core.models import FormularioFase2
from core.tablas_referencia import TABLA_DEPENDENCIAS
from datetime import date, timedelta
import random


class Command(BaseCommand):
    help = 'Crea 10 formularios Fase 2 de prueba vinculados a diferentes anomalías de distintos puestos de control'

    def handle(self, *args, **options):
        self.stdout.write(self.style.SUCCESS('Creando 10 formularios Fase 2 de prueba...'))
        
        # Datos de prueba variados
        datos_prueba = [
            {
                'codigo_puesto': 'MDD001',
                'nombre_puesto': 'Iñapari - Frontera Brasil',
                'tipo_establecimiento': 'PCM',
                'acciones_operativas': 'Se realizó un control exhaustivo de documentación en el puesto fronterizo. Se verificaron 45 pasaportes y se detectaron 3 casos con documentación irregular. Se procedió a la derivación a control secundario.',
                'eventos_justificacion': 'Vuelo de repatriación desde Brasil con 12 ciudadanos peruanos. Evento deportivo internacional en la región fronteriza.',
                'cantidad_derivados_secundarios': 3,
                'cantidad_inadmitidos': 1,
                'cantidad_alertas_migratorias': 2,
            },
            {
                'codigo_puesto': 'PUN002',
                'nombre_puesto': 'Yunguyo - Frontera Bolivia',
                'tipo_establecimiento': 'PCM',
                'acciones_operativas': 'Control migratorio intensificado durante el fin de semana. Se implementaron turnos adicionales y se coordinó con autoridades bolivianas para control conjunto.',
                'eventos_justificacion': 'Festival cultural binacional que generó aumento de tráfico. Operativo conjunto con Policía Nacional.',
                'cantidad_derivados_secundarios': 5,
                'cantidad_inadmitidos': 2,
                'cantidad_alertas_migratorias': 4,
            },
            {
                'codigo_puesto': '03',
                'nombre_puesto': 'PCM - PUERTO JULI (Puno)',
                'tipo_establecimiento': 'PCM',
                'acciones_operativas': 'Se realizó inspección de embarcaciones y control de pasajeros. Se detectaron irregularidades en 2 embarcaciones menores.',
                'eventos_justificacion': 'Temporada alta de turismo en el Lago Titicaca. Operativo de seguridad acuática.',
                'cantidad_derivados_secundarios': 2,
                'cantidad_inadmitidos': 0,
                'cantidad_alertas_migratorias': 1,
            },
            {
                'codigo_puesto': '26',
                'nombre_puesto': 'PCM - PUERTO CALLAO (Callao)',
                'tipo_establecimiento': 'PCM',
                'acciones_operativas': 'Control de carga y pasajeros en terminal portuario. Se realizó inspección de contenedores y coordinación con Aduanas.',
                'eventos_justificacion': 'Llegada de buque de carga con 150 pasajeros. Operativo de seguridad portuaria.',
                'cantidad_derivados_secundarios': 8,
                'cantidad_inadmitidos': 3,
                'cantidad_alertas_migratorias': 6,
            },
            {
                'codigo_puesto': '30',
                'nombre_puesto': 'PCM - A.I.A.R.B. (Arequipa)',
                'tipo_establecimiento': 'PCM',
                'acciones_operativas': 'Control migratorio en aeropuerto internacional. Se implementaron filtros adicionales y se coordinó con línea aérea.',
                'eventos_justificacion': 'Vuelos charter desde Chile y Bolivia. Evento empresarial internacional en la ciudad.',
                'cantidad_derivados_secundarios': 4,
                'cantidad_inadmitidos': 1,
                'cantidad_alertas_migratorias': 3,
            },
            {
                'codigo_puesto': '100',
                'nombre_puesto': 'JZ - LIMA (Servicio Web Breña)',
                'tipo_establecimiento': 'JZ',
                'acciones_operativas': 'Revisión de expedientes y coordinación con oficinas regionales. Se implementaron medidas de control administrativo.',
                'eventos_pais_limitrofe': 'Situación migratoria compleja en países limítrofes generó aumento de solicitudes. Coordinación con consulados.',
            },
            {
                'codigo_puesto': '35',
                'nombre_puesto': 'JZ - IQUITOS (Loreto)',
                'tipo_establecimiento': 'JZ',
                'acciones_operativas': 'Coordinación con puestos de control fluviales. Se realizó capacitación a personal de frontera.',
                'eventos_pais_limitrofe': 'Aumento de tráfico fluvial desde Colombia y Brasil. Operativo conjunto con Marina de Guerra.',
            },
            {
                'codigo_puesto': '117',
                'nombre_puesto': 'PCF - TRIPARTITO (Tacna)',
                'tipo_establecimiento': 'PCM',
                'acciones_operativas': 'Control en punto fronterizo tripartito. Coordinación con autoridades de Chile y Bolivia.',
                'eventos_justificacion': 'Evento comercial binacional. Operativo de seguridad fronteriza.',
                'cantidad_derivados_secundarios': 6,
                'cantidad_inadmitidos': 2,
                'cantidad_alertas_migratorias': 5,
            },
            {
                'codigo_puesto': '14',
                'nombre_puesto': 'PCM - A.I.A.V.A. (Cusco)',
                'tipo_establecimiento': 'PCM',
                'acciones_operativas': 'Control en aeropuerto internacional. Se implementaron turnos adicionales durante temporada alta.',
                'eventos_justificacion': 'Temporada alta de turismo. Vuelos charter desde Estados Unidos y Europa.',
                'cantidad_derivados_secundarios': 7,
                'cantidad_inadmitidos': 1,
                'cantidad_alertas_migratorias': 4,
            },
            {
                'codigo_puesto': '112',
                'nombre_puesto': 'JZ - CALLAO (MAC Callao)',
                'tipo_establecimiento': 'JZ',
                'acciones_operativas': 'Coordinación con terminales portuarios y aeroportuarios. Revisión de procedimientos operativos.',
                'eventos_pais_limitrofe': 'Aumento de tráfico marítimo y aéreo desde países vecinos. Coordinación con autoridades portuarias.',
            },
        ]
        
        formularios_creados = 0
        
        for i, datos in enumerate(datos_prueba):
            try:
                # Obtener información del puesto desde TABLA_DEPENDENCIAS si está disponible
                codigo = datos['codigo_puesto']
                if codigo in TABLA_DEPENDENCIAS:
                    info = TABLA_DEPENDENCIAS[codigo]
                    establecimiento = info.get('establecimiento', datos['nombre_puesto'])
                    # Limpiar el nombre del establecimiento
                    if establecimiento.startswith('PCF - '):
                        establecimiento = establecimiento.replace('PCF - ', '')
                    elif establecimiento.startswith('PCM - '):
                        establecimiento = establecimiento.replace('PCM - ', '')
                    elif establecimiento.startswith('JZ - '):
                        establecimiento = establecimiento.replace('JZ - ', '')
                    # Remover información entre paréntesis al final
                    if ' (' in establecimiento:
                        establecimiento = establecimiento.split(' (')[0]
                    datos['nombre_puesto'] = establecimiento.strip()
                
                # Fecha de anomalía variada (últimos 15 días)
                dias_atras = random.randint(0, 15)
                fecha_anomalia = date.today() - timedelta(days=dias_atras)
                
                # Crear formulario
                formulario = FormularioFase2.objects.create(
                    codigo_puesto=datos['codigo_puesto'],
                    nombre_puesto=datos['nombre_puesto'],
                    tipo_establecimiento=datos['tipo_establecimiento'],
                    fecha_anomalia=fecha_anomalia,
                    acciones_operativas=datos['acciones_operativas'],
                    eventos_justificacion=datos.get('eventos_justificacion', ''),
                    cantidad_derivados_secundarios=datos.get('cantidad_derivados_secundarios', 0),
                    cantidad_inadmitidos=datos.get('cantidad_inadmitidos', 0),
                    cantidad_alertas_migratorias=datos.get('cantidad_alertas_migratorias', 0),
                    eventos_pais_limitrofe=datos.get('eventos_pais_limitrofe', ''),
                    notas_adicionales=f'Formulario de prueba #{i+1} - Generado automáticamente para testing del sistema.',
                )
                
                formularios_creados += 1
                self.stdout.write(
                    self.style.SUCCESS(
                        f'[OK] Formulario {formularios_creados}/10 creado: {formulario.nombre_puesto} '
                        f'({formulario.codigo_puesto}) - {formulario.fecha_anomalia}'
                    )
                )
                
            except Exception as e:
                self.stdout.write(
                    self.style.ERROR(
                        f'[ERROR] Error al crear formulario para {datos.get("codigo_puesto", "N/A")}: {str(e)}'
                    )
                )
        
        self.stdout.write(
            self.style.SUCCESS(
                f'\nProceso completado: {formularios_creados} formularios Fase 2 creados exitosamente.'
            )
        )

