"""
Configuración de correo electrónico SRIM
Este archivo contiene las credenciales de correo de forma segura.

IMPORTANTE: Este archivo NO debe ser commiteado a Git.
Agregar a .gitignore: Alertas/Alertas/email_config.py
"""

# Configuración de correo electrónico SRIM
EMAIL_USER = "operacionessrim@migraciones.gob.pe"
EMAIL_PASSWORD = "migraciones2025."  # ACTUALIZAR AQUÍ cuando cambie la contraseña
EMAIL_SMTP_SERVER = "owa.migraciones.gob.pe"
EMAIL_SMTP_PORT = 587

# Destinatarios por defecto
EMAIL_DESTINATARIOS = ["dcantorin@migraciones.gob.pe"]
#EMAIL_CC = ["dcantorin@migraciones.gob.pe"]
EMAIL_CC = [
    "dcantorin@migraciones.gob.pe",
    "richpas@migraciones.gob.pe",
    #"lvilchez@migraciones.gob.pe",  # Comentado temporalmente
    "ecaceres@migraciones.gob.pe",
    "fdelatorre@migraciones.gob.pe"
    #"locador_srim_13@migraciones.gob.pe",
]
