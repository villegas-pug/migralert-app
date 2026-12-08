from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from django.utils import timezone
from core.models import UsuarioInstitucional

User = get_user_model()

class Command(BaseCommand):
    help = 'Crea un usuario administrador por defecto para el sistema'

    def add_arguments(self, parser):
        parser.add_argument(
            '--username',
            type=str,
            default='admin',
            help='Nombre de usuario para el administrador (default: admin)'
        )
        parser.add_argument(
            '--email',
            type=str,
            default='admin@migraciones.gob.pe',
            help='Email para el administrador'
        )
        parser.add_argument(
            '--password',
            type=str,
            default='admin123',
            help='Contraseña para el administrador (default: admin123)'
        )

    def handle(self, *args, **options):
        username = options['username']
        email = options['email']
        password = options['password']

        # Verificar si el usuario ya existe
        if User.objects.filter(username=username).exists():
            self.stdout.write(
                self.style.WARNING(f'El usuario "{username}" ya existe.')
            )
            return

        try:
            # Crear usuario institucional
            user = UsuarioInstitucional.objects.create_user(
                username=username,
                email=email,
                password=password,
                first_name='Administrador',
                last_name='Sistema',
                fecha_ingreso=timezone.now().date(),
                is_staff=True,
                is_superuser=True,
                is_active=True
            )

            self.stdout.write(
                self.style.SUCCESS(
                    f'Usuario administrador "{username}" creado exitosamente.\n'
                    f'Email: {email}\n'
                    f'Contraseña: {password}\n'
                    f'IMPORTANTE: Cambie la contraseña después del primer login.'
                )
            )

        except Exception as e:
            self.stdout.write(
                self.style.ERROR(f'Error al crear el usuario: {str(e)}')
            )
