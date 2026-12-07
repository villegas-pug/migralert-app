from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from core.models import Dependencia, Area, PuestoControl
from datetime import date

User = get_user_model()

class Command(BaseCommand):
    help = 'Crea datos de ejemplo para la aplicación'

    def handle(self, *args, **options):
        self.stdout.write('Creando datos de ejemplo...')
        
        # Crear dependencias
        dependencias_data = [
            {
                'codigo': 'LIM001',
                'nombre': 'Oficina Principal Lima',
                'direccion': 'Av. Javier Prado Este 4200, San Borja',
                'ciudad': 'Lima',
                'estado': 'Lima',
                'codigo_postal': '15036',
                'telefono': '+51-1-234-5678',
                'email': 'lima@migraciones.gob.pe'
            },
            {
                'codigo': 'ARE001',
                'nombre': 'Oficina Regional Arequipa',
                'direccion': 'Calle San Francisco 123, Centro Histórico',
                'ciudad': 'Arequipa',
                'estado': 'Arequipa',
                'codigo_postal': '04001',
                'telefono': '+51-54-234-5678',
                'email': 'arequipa@migraciones.gob.pe'
            },
            {
                'codigo': 'CUS001',
                'nombre': 'Oficina Regional Cusco',
                'direccion': 'Av. El Sol 123, Centro Histórico',
                'ciudad': 'Cusco',
                'estado': 'Cusco',
                'codigo_postal': '08000',
                'telefono': '+51-84-234-5678',
                'email': 'cusco@migraciones.gob.pe'
            },
            {
                'codigo': 'TRU001',
                'nombre': 'Oficina Regional Trujillo',
                'direccion': 'Av. España 456, Centro',
                'ciudad': 'Trujillo',
                'estado': 'La Libertad',
                'codigo_postal': '13001',
                'telefono': '+51-44-234-5678',
                'email': 'trujillo@migraciones.gob.pe'
            },
            {
                'codigo': 'PIU001',
                'nombre': 'Oficina Regional Piura',
                'direccion': 'Av. Grau 789, Centro',
                'ciudad': 'Piura',
                'estado': 'Piura',
                'codigo_postal': '20001',
                'telefono': '+51-73-234-5678',
                'email': 'piura@migraciones.gob.pe'
            },
            {
                'codigo': 'CHI001',
                'nombre': 'Oficina Regional Chiclayo',
                'direccion': 'Av. Balta 321, Centro',
                'ciudad': 'Chiclayo',
                'estado': 'Lambayeque',
                'codigo_postal': '14001',
                'telefono': '+51-74-234-5678',
                'email': 'chiclayo@migraciones.gob.pe'
            },
            {
                'codigo': 'IQT001',
                'nombre': 'Oficina Regional Iquitos',
                'direccion': 'Av. Putumayo 654, Centro',
                'ciudad': 'Iquitos',
                'estado': 'Loreto',
                'codigo_postal': '16001',
                'telefono': '+51-65-234-5678',
                'email': 'iquitos@migraciones.gob.pe'
            },
            {
                'codigo': 'TAC001',
                'nombre': 'Oficina Regional Tacna',
                'direccion': 'Av. Bolognesi 987, Centro',
                'ciudad': 'Tacna',
                'estado': 'Tacna',
                'codigo_postal': '23001',
                'telefono': '+51-52-234-5678',
                'email': 'tacna@migraciones.gob.pe'
            }
        ]
        
        dependencias_creadas = []
        for dep_data in dependencias_data:
            dependencia, created = Dependencia.objects.get_or_create(
                codigo=dep_data['codigo'],
                defaults=dep_data
            )
            dependencias_creadas.append(dependencia)
            if created:
                self.stdout.write(f'✓ Dependencia creada: {dependencia.nombre}')
            else:
                self.stdout.write(f'- Dependencia ya existe: {dependencia.nombre}')
        
        # Crear áreas para cada dependencia
        tipos_areas = [
            'Administración',
            'Control Migratorio',
            'Documentación',
            'Seguridad',
            'Recursos Humanos',
            'Tecnología'
        ]
        
        areas_creadas = []
        for dependencia in dependencias_creadas:
            for i, tipo_area in enumerate(tipos_areas):
                area, created = Area.objects.get_or_create(
                    codigo=f'{dependencia.codigo}A{i+1:02d}',
                    dependencia=dependencia,
                    defaults={
                        'nombre': f'{tipo_area} - {dependencia.ciudad}',
                        'descripcion': f'Área de {tipo_area} en {dependencia.nombre}',
                        'responsable': f'Responsable de {tipo_area}'
                    }
                )
                areas_creadas.append(area)
                if created:
                    self.stdout.write(f'✓ Área creada: {area.nombre}')
        
        # Crear puestos de control
        tipos_puestos = [
            ('ADMINISTRATIVO', 'Administrativo'),
            ('OPERATIVO', 'Operativo'),
            ('SUPERVISOR', 'Supervisor'),
            ('TECNICO', 'Técnico'),
            ('SEGURIDAD', 'Seguridad')
        ]
        
        puestos_creados = []
        for area in areas_creadas:
            for i, (codigo_tipo, nombre_tipo) in enumerate(tipos_puestos):
                puesto, created = PuestoControl.objects.get_or_create(
                    codigo=f'{area.codigo}P{i+1:02d}',
                    area=area,
                    defaults={
                        'nombre': f'{nombre_tipo} - {area.nombre}',
                        'tipo_puesto': codigo_tipo,
                        'descripcion': f'Puesto de {nombre_tipo} en {area.nombre}',
                        'nivel_jerarquico': i + 1
                    }
                )
                puestos_creados.append(puesto)
                if created:
                    self.stdout.write(f'✓ Puesto creado: {puesto.nombre}')
        
        # Crear usuario administrador
        admin_user, created = User.objects.get_or_create(
            username='admin',
            defaults={
                'first_name': 'Administrador',
                'last_name': 'Sistema',
                'email': 'admin@migraciones.gob.pe',
                'numero_empleado': 'EMP001',
                'fecha_ingreso': date.today(),
                'is_staff': True,
                'is_superuser': True,
                'is_active': True
            }
        )
        
        if created:
            admin_user.set_password('admin123')
            admin_user.save()
            self.stdout.write('✓ Usuario administrador creado: admin/admin123')
        else:
            self.stdout.write('- Usuario administrador ya existe')
        
        # Crear usuario de prueba
        test_user, created = User.objects.get_or_create(
            username='test',
            defaults={
                'first_name': 'Usuario',
                'last_name': 'Prueba',
                'email': 'test@migraciones.gob.pe',
                'numero_empleado': 'EMP002',
                'fecha_ingreso': date.today(),
                'is_staff': False,
                'is_superuser': False,
                'is_active': True
            }
        )
        
        if created and puestos_creados:
            test_user.puesto_control = puestos_creados[0]
            test_user.set_password('test123')
            test_user.save()
            self.stdout.write('✓ Usuario de prueba creado: test/test123')
        elif not created:
            self.stdout.write('- Usuario de prueba ya existe')
        
        self.stdout.write(
            self.style.SUCCESS(
                f'\n¡Datos de ejemplo creados exitosamente!\n'
                f'- {len(dependencias_creadas)} dependencias\n'
                f'- {len(areas_creadas)} áreas\n'
                f'- {len(puestos_creados)} puestos de control\n'
                f'- 2 usuarios\n\n'
                f'Credenciales de acceso:\n'
                f'Admin: admin / admin123\n'
                f'Usuario: test / test123'
            )
        )
