from django.db import models
from django.contrib.auth.models import AbstractUser
from django.core.validators import RegexValidator


class Dependencia(models.Model):
    """
    Modelo para representar las diferentes dependencias de la institución
    a nivel nacional (ej: Oficinas regionales, sucursales, etc.)
    """
    nombre = models.CharField(
        max_length=200, 
        verbose_name="Nombre de la Dependencia",
        help_text="Nombre completo de la dependencia"
    )
    codigo = models.CharField(
        max_length=10, 
        unique=True,
        verbose_name="Código",
        help_text="Código único de identificación de la dependencia",
        validators=[RegexValidator(
            regex=r'^[A-Z0-9]+$',
            message='El código debe contener solo letras mayúsculas y números'
        )]
    )
    direccion = models.TextField(
        verbose_name="Dirección",
        help_text="Dirección física de la dependencia"
    )
    ciudad = models.CharField(
        max_length=100,
        verbose_name="Ciudad"
    )
    estado = models.CharField(
        max_length=100,
        verbose_name="Estado"
    )
    codigo_postal = models.CharField(
        max_length=10,
        verbose_name="Código Postal",
        validators=[RegexValidator(
            regex=r'^\d{5}$',
            message='El código postal debe tener 5 dígitos'
        )]
    )
    telefono = models.CharField(
        max_length=20,
        verbose_name="Teléfono",
        validators=[RegexValidator(
            regex=r'^\+?1?\d{9,15}$',
            message='Formato de teléfono inválido'
        )]
    )
    email = models.EmailField(
        verbose_name="Correo Electrónico",
        help_text="Correo electrónico de contacto de la dependencia"
    )
    activa = models.BooleanField(
        default=True,
        verbose_name="Activa",
        help_text="Indica si la dependencia está activa"
    )
    fecha_creacion = models.DateTimeField(
        auto_now_add=True,
        verbose_name="Fecha de Creación"
    )
    fecha_actualizacion = models.DateTimeField(
        auto_now=True,
        verbose_name="Fecha de Actualización"
    )

    class Meta:
        verbose_name = "Dependencia"
        verbose_name_plural = "Dependencias"
        ordering = ['nombre']

    def __str__(self):
        return f"{self.nombre} ({self.codigo})"


class Area(models.Model):
    """
    Modelo para representar las diferentes áreas dentro de cada dependencia
    """
    nombre = models.CharField(
        max_length=200,
        verbose_name="Nombre del Área"
    )
    codigo = models.CharField(
        max_length=10,
        verbose_name="Código",
        help_text="Código único del área dentro de la dependencia",
        validators=[RegexValidator(
            regex=r'^[A-Z0-9]+$',
            message='El código debe contener solo letras mayúsculas y números'
        )]
    )
    dependencia = models.ForeignKey(
        Dependencia,
        on_delete=models.CASCADE,
        related_name='areas',
        verbose_name="Dependencia"
    )
    descripcion = models.TextField(
        blank=True,
        null=True,
        verbose_name="Descripción",
        help_text="Descripción detallada del área"
    )
    responsable = models.CharField(
        max_length=200,
        blank=True,
        null=True,
        verbose_name="Responsable",
        help_text="Nombre del responsable del área"
    )
    activa = models.BooleanField(
        default=True,
        verbose_name="Activa"
    )
    fecha_creacion = models.DateTimeField(
        auto_now_add=True,
        verbose_name="Fecha de Creación"
    )
    fecha_actualizacion = models.DateTimeField(
        auto_now=True,
        verbose_name="Fecha de Actualización"
    )

    class Meta:
        verbose_name = "Área"
        verbose_name_plural = "Áreas"
        ordering = ['dependencia', 'nombre']
        unique_together = ['codigo', 'dependencia']

    def __str__(self):
        return f"{self.nombre} - {self.dependencia.nombre}"


class PuestoControl(models.Model):
    """
    Modelo para representar los diferentes puestos de control dentro de cada área
    """
    TIPOS_PUESTO = [
        ('ADMINISTRATIVO', 'Administrativo'),
        ('OPERATIVO', 'Operativo'),
        ('SUPERVISOR', 'Supervisor'),
        ('TECNICO', 'Técnico'),
        ('SEGURIDAD', 'Seguridad'),
    ]

    nombre = models.CharField(
        max_length=200,
        verbose_name="Nombre del Puesto"
    )
    codigo = models.CharField(
        max_length=10,
        verbose_name="Código",
        help_text="Código único del puesto dentro del área",
        validators=[RegexValidator(
            regex=r'^[A-Z0-9]+$',
            message='El código debe contener solo letras mayúsculas y números'
        )]
    )
    area = models.ForeignKey(
        Area,
        on_delete=models.CASCADE,
        related_name='puestos_control',
        verbose_name="Área"
    )
    tipo_puesto = models.CharField(
        max_length=20,
        choices=TIPOS_PUESTO,
        verbose_name="Tipo de Puesto"
    )
    descripcion = models.TextField(
        blank=True,
        null=True,
        verbose_name="Descripción",
        help_text="Descripción detallada del puesto"
    )
    nivel_jerarquico = models.PositiveIntegerField(
        default=1,
        verbose_name="Nivel Jerárquico",
        help_text="Nivel jerárquico del puesto (1=mayor nivel)"
    )
    activo = models.BooleanField(
        default=True,
        verbose_name="Activo"
    )
    fecha_creacion = models.DateTimeField(
        auto_now_add=True,
        verbose_name="Fecha de Creación"
    )
    fecha_actualizacion = models.DateTimeField(
        auto_now=True,
        verbose_name="Fecha de Actualización"
    )

    class Meta:
        verbose_name = "Puesto de Control"
        verbose_name_plural = "Puestos de Control"
        ordering = ['area', 'nivel_jerarquico', 'nombre']
        unique_together = ['codigo', 'area']

    def __str__(self):
        return f"{self.nombre} - {self.area.nombre}"


class UsuarioInstitucional(AbstractUser):
    """
    Modelo de usuario extendido para la gestión institucional
    """
    numero_empleado = models.CharField(
        max_length=20,
        unique=True,
        blank=True,
        null=True,
        verbose_name="Número de Empleado",
        help_text="Número único de empleado en la institución (se genera automáticamente si no se proporciona)"
    )
    puesto_control = models.ForeignKey(
        PuestoControl,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='usuarios',
        verbose_name="Puesto de Control"
    )
    telefono_institucional = models.CharField(
        max_length=20,
        blank=True,
        null=True,
        verbose_name="Teléfono Institucional",
        validators=[RegexValidator(
            regex=r'^\+?1?\d{9,15}$',
            message='Formato de teléfono inválido'
        )]
    )
    extension = models.CharField(
        max_length=10,
        blank=True,
        null=True,
        verbose_name="Extensión",
        help_text="Extensión telefónica interna"
    )
    fecha_ingreso = models.DateTimeField(auto_now_add=True)
    fecha_nacimiento = models.DateField(
        blank=True,
        null=True,
        verbose_name="Fecha de Nacimiento"
    )
    activo = models.BooleanField(
        default=True,
        verbose_name="Usuario Activo",
        help_text="Indica si el usuario está activo en el sistema"
    )
    fecha_ultimo_acceso = models.DateTimeField(
        blank=True,
        null=True,
        verbose_name="Último Acceso"
    )
    notas = models.TextField(
        blank=True,
        null=True,
        verbose_name="Notas",
        help_text="Notas adicionales sobre el usuario"
    )

    class Meta:
        verbose_name = "Usuario Institucional"
        verbose_name_plural = "Usuarios Institucionales"
        ordering = ['last_name', 'first_name']

    def __str__(self):
        numero = self.numero_empleado or "Sin número"
        return f"{self.get_full_name()} ({numero})"

    @property
    def dependencia(self):
        """Retorna la dependencia del usuario a través de su puesto de control"""
        if self.puesto_control:
            return self.puesto_control.area.dependencia
        return None

    @property
    def area(self):
        """Retorna el área del usuario a través de su puesto de control"""
        if self.puesto_control:
            return self.puesto_control.area
        return None

    def get_full_name(self):
        """Retorna el nombre completo del usuario"""
        return f"{self.first_name} {self.last_name}".strip()

    def save(self, *args, **kwargs):
        import uuid
        from datetime import datetime
        
        # Asegurar que el email sea único
        if not self.email:
            self.email = f"{self.username}@institucion.com"
        
        # Generar número de empleado automáticamente si no se proporciona
        if not self.numero_empleado:
            # Formato más corto: PREFIJO-YYMMDD-XXXX (máximo 17 caracteres)
            fecha = datetime.now().strftime('%y%m%d')  # YYMMDD = 6 caracteres
            unique_id = str(uuid.uuid4())[:4].upper()  # 4 caracteres del UUID
            # Si tiene puesto_control es inspector, si no es admin
            prefix = "INS" if self.puesto_control else "ADM"
            self.numero_empleado = f"{prefix}-{fecha}-{unique_id}"  # Total: 17 caracteres
        
        super().save(*args, **kwargs)


class FormularioFase2(models.Model):
    """
    Modelo para almacenar las respuestas del formulario Fase 2
    sobre acciones operativas y justificaciones de anomalías
    """
    TIPO_ESTABLECIMIENTO_CHOICES = [
        ('PCM', 'Puesto de Control Migratorio (PCM)'),
        ('JZ', 'Jefatura Zonal (JZ)'),
    ]
    
    # Información del puesto y anomalía
    codigo_puesto = models.CharField(
        max_length=20,
        verbose_name="Código del Puesto",
        help_text="Código del puesto de control donde se detectó la anomalía"
    )
    nombre_puesto = models.CharField(
        max_length=200,
        verbose_name="Nombre del Puesto",
        help_text="Nombre del puesto de control"
    )
    tipo_establecimiento = models.CharField(
        max_length=10,
        choices=TIPO_ESTABLECIMIENTO_CHOICES,
        verbose_name="Tipo de Establecimiento"
    )
    fecha_anomalia = models.DateField(
        verbose_name="Fecha de Registro del Formulario",
        help_text="Fecha en que se registró el formulario"
    )
    
    # Preguntas comunes
    acciones_operativas = models.TextField(
        verbose_name="Acciones Operativas Realizadas y Resultados",
        help_text="Indique las acciones operativas realizadas y resultados en mérito a la anomalía"
    )
    
    # Preguntas específicas para PCM
    eventos_justificacion = models.TextField(
        blank=True,
        null=True,
        verbose_name="Eventos que Justifican la Anomalía",
        help_text="¿Hubo algún evento que justifique la anomalía? (vuelos repatriados, expulsiones, órdenes de salida, etc.)"
    )
    cantidad_derivados_secundarios = models.PositiveIntegerField(
        default=0,
        blank=True,
        null=True,
        verbose_name="Ciudadanos Derivados a Control Secundarios",
        help_text="Cantidad de ciudadanos derivados a Control Secundarios"
    )
    cantidad_inadmitidos = models.PositiveIntegerField(
        default=0,
        blank=True,
        null=True,
        verbose_name="Ciudadanos Inadmitidos",
        help_text="Cantidad de ciudadanos inadmitidos"
    )
    cantidad_alertas_migratorias = models.PositiveIntegerField(
        default=0,
        blank=True,
        null=True,
        verbose_name="Ciudadanos con Alertas Migratorias",
        help_text="Cantidad de ciudadanos con alertas migratorias"
    )
    
    # Preguntas específicas para JZ
    eventos_pais_limitrofe = models.TextField(
        blank=True,
        null=True,
        verbose_name="Eventos en País Limítrofe",
        help_text="¿Hubo algún evento en el país limítrofe que justifique la anomalía?"
    )
    
    # Metadatos
    usuario = models.ForeignKey(
        UsuarioInstitucional,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='formularios_fase2',
        verbose_name="Usuario que Completó el Formulario"
    )
    fecha_creacion = models.DateTimeField(
        auto_now_add=True,
        verbose_name="Fecha de Creación"
    )
    fecha_actualizacion = models.DateTimeField(
        auto_now=True,
        verbose_name="Fecha de Actualización"
    )
    notas_adicionales = models.TextField(
        blank=True,
        null=True,
        verbose_name="Notas Adicionales",
        help_text="Información adicional relevante"
    )
    
    class Meta:
        verbose_name = "Formulario Fase 2"
        verbose_name_plural = "Formularios Fase 2"
        ordering = ['-fecha_creacion']
        indexes = [
            models.Index(fields=['codigo_puesto', 'fecha_anomalia']),
            models.Index(fields=['tipo_establecimiento']),
        ]
    
    def __str__(self):
        return f"Formulario Fase 2 - {self.nombre_puesto} ({self.fecha_anomalia})"
    
    def es_pcm(self):
        """Retorna True si el establecimiento es PCM"""
        return self.tipo_establecimiento == 'PCM'
    
    def es_jz(self):
        """Retorna True si el establecimiento es JZ"""
        return self.tipo_establecimiento == 'JZ'


class SeguimientoAnomalia(models.Model):
    """
    Modelo para registrar el seguimiento de anomalías enviadas por correo.
    Cada serie enviada en un correo se registra con su llave única y fecha de envío.
    """
    # Información de la serie (llave única)
    s_id_dependencia = models.CharField(
        max_length=20,
        verbose_name="Código de Dependencia",
        help_text="Código de la dependencia donde se detectó la anomalía"
    )
    nombre_dependencia = models.CharField(
        max_length=200,
        verbose_name="Nombre de la Dependencia"
    )
    tipo_flujo = models.CharField(
        max_length=1,
        choices=[('E', 'Entradas'), ('S', 'Salidas')],
        verbose_name="Tipo de Flujo"
    )
    nacionalidad = models.CharField(
        max_length=10,
        verbose_name="Nacionalidad",
        help_text="Código de nacionalidad"
    )
    etareo = models.CharField(
        max_length=1,
        verbose_name="Grupo Etáreo",
        help_text="N=Niños, A=Adultos, M=Mayores"
    )
    sexo = models.CharField(
        max_length=1,
        choices=[('F', 'Femenino'), ('M', 'Masculino')],
        verbose_name="Sexo"
    )
    
    # Información del correo enviado
    fecha_envio_correo = models.DateTimeField(
        verbose_name="Fecha de Envío del Correo",
        help_text="Fecha y hora del último envío del correo con esta serie"
    )
    fecha_envio_dia = models.DateField(
        verbose_name="Fecha de Envío (Día)",
        help_text="Fecha del día en que se envió el correo (sin hora), para restricción única diaria"
    )
    
    # Información de riesgo calculada
    valores_dias = models.JSONField(
        default=list,
        verbose_name="Valores de Días",
        help_text="Array de 7 valores (0 o 1) para los últimos 7 días"
    )
    frecuencia = models.PositiveIntegerField(
        default=0,
        verbose_name="Frecuencia",
        help_text="Número de días con anomalías"
    )
    persistencia = models.PositiveIntegerField(
        default=0,
        verbose_name="Persistencia",
        help_text="Duración del bloque consecutivo más largo"
    )
    pf = models.PositiveIntegerField(
        default=1,
        verbose_name="Puntuación de Frecuencia (PF)",
        help_text="1=Bajo, 2=Medio, 3=Alto"
    )
    pp = models.PositiveIntegerField(
        default=1,
        verbose_name="Puntuación de Persistencia (PP)",
        help_text="1=Bajo, 2=Medio, 3=Alto"
    )
    pr = models.PositiveIntegerField(
        default=1,
        verbose_name="Producto (PR)",
        help_text="PF × PP"
    )
    riesgo = models.CharField(
        max_length=10,
        choices=[('Bajo', 'Bajo'), ('Medio', 'Medio'), ('Alto', 'Alto')],
        verbose_name="Riesgo",
        help_text="Nivel de riesgo calculado"
    )
    
    # Formulario Fase 2 vinculado
    formulario_fase2 = models.ForeignKey(
        FormularioFase2,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='seguimientos_anomalias',
        verbose_name="Formulario Fase 2",
        help_text="Formulario Fase 2 registrado para esta serie"
    )
    
    # Metadatos
    fecha_creacion = models.DateTimeField(
        auto_now_add=True,
        verbose_name="Fecha de Creación"
    )
    fecha_actualizacion = models.DateTimeField(
        auto_now=True,
        verbose_name="Fecha de Actualización"
    )
    
    class Meta:
        verbose_name = "Seguimiento de Anomalía"
        verbose_name_plural = "Seguimientos de Anomalías"
        ordering = ['-fecha_envio_correo', '-fecha_creacion']
        indexes = [
            models.Index(fields=['s_id_dependencia', 'fecha_envio_correo']),
            models.Index(fields=['riesgo']),
            models.Index(fields=['tipo_flujo', 'nacionalidad', 'etareo', 'sexo']),
        ]
        # Índice único compuesto para evitar duplicados de la misma serie en el mismo día
        # Permite múltiples envíos del mismo correo en el día, pero un solo registro por serie
        unique_together = [
            ['s_id_dependencia', 'tipo_flujo', 'nacionalidad', 'etareo', 'sexo', 'fecha_envio_dia']
        ]
    
    def __str__(self):
        return f"Seguimiento - {self.nombre_dependencia} - {self.get_tipo_flujo_display()} - {self.nacionalidad} ({self.fecha_envio_correo.strftime('%Y-%m-%d %H:%M')})"
    
    def get_llave_serie(self):
        """Retorna la llave única de la serie"""
        return f"{self.tipo_flujo}-{self.nacionalidad}-{self.etareo}-{self.sexo}"
    
    def tiene_formulario(self):
        """Retorna True si tiene un formulario Fase 2 registrado"""
        return self.formulario_fase2 is not None