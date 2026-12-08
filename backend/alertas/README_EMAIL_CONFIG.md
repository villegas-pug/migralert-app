# Configuración de Correo Electrónico

## Archivo de Configuración Seguro

Las credenciales de correo electrónico se almacenan en el archivo `email_config.py` que **NO debe ser commiteado a Git**.

## Cómo Actualizar la Contraseña del Correo

1. **Abrir el archivo**: `Alertas/Alertas/email_config.py`

2. **Actualizar la contraseña** en la línea:
   ```python
   EMAIL_PASSWORD = "tu_nueva_contraseña_aqui"
   ```

3. **Guardar el archivo**

4. **Reiniciar el servidor Django** si está corriendo:
   ```bash
   python manage.py runserver
   ```

## Estructura del Archivo

El archivo `email_config.py` contiene:

```python
EMAIL_USER = "srim@migraciones.gob.pe"
EMAIL_PASSWORD = "tu_contraseña"  # ACTUALIZAR AQUÍ
EMAIL_SMTP_SERVER = "owa.migraciones.gob.pe"
EMAIL_SMTP_PORT = 587
EMAIL_DESTINATARIOS = ["dcantorin@migraciones.gob.pe"]
EMAIL_CC = ["dcantorin@migraciones.gob.pe"]
```

## Seguridad

- ✅ El archivo `email_config.py` está en `.gitignore` y NO se commitea a Git
- ✅ Solo existe localmente en tu máquina
- ✅ Puedes actualizar la contraseña sin riesgo de exponerla

## Si el archivo no existe

Si por alguna razón el archivo `email_config.py` no existe, el sistema usará variables de entorno como respaldo. Puedes crear el archivo copiando `email_config.example.py`:

```bash
cp Alertas/Alertas/email_config.example.py Alertas/Alertas/email_config.py
```

Luego edita `email_config.py` con tus credenciales reales.

