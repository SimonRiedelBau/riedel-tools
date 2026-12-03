# bautagebuch
## Fotos im Bericht

Fotos lassen sich direkt am Bericht ablegen:

- **Computer** (`index.html`): im Formular unter „Anhang“ auf **+ Fotos hinzufügen** klicken (mehrere Dateien möglich) oder im Chat über „Foto“.
- **Handy** (`mobile.html`): Formular → Reiter **Fotos** → **📷 Foto aufnehmen** (Kamera) oder **🖼 Aus Galerie**, alternativ 📷 im Chat.

Fotos werden auf max. 1600 px verkleinert und beim Speichern (Entwurf oder Bestätigen) im privaten Supabase-Storage-Bucket `bautagebuch-fotos` unter `<projekt_id>/<foto_id>.jpg` abgelegt. Am Bericht steht die Liste in der Spalte `medien` (jsonb). Beim Bearbeiten werden sie wieder geladen, im PDF erscheinen sie im Anhang. Entfernte Fotos und Fotos gelöschter Berichte/Projekte werden aus dem Speicher gelöscht.

**Einmalige Einrichtung:** `supabase-setup.sql` im Supabase SQL Editor des Bautagebuch-Projekts ausführen. Ohne Einrichtung wird der Bericht trotzdem gespeichert, die App weist dann aber darauf hin, dass die Fotos nicht abgelegt werden konnten.
