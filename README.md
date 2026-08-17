# Acertijo de tarjetas 3D

Visor local para mover, rotar, voltear y solapar dos tarjetas con sus caras A/B.

## Abrir

Desde esta carpeta:

```sh
python3 -m http.server 8000
```

Después abre [http://localhost:8000](http://localhost:8000).

La app no necesita Internet. Three.js está incluido en `vendor/`.

## Controles

- Arrastrar una tarjeta: seleccionarla y moverla en el plano frontal.
- Girar dos dedos sobre una tarjeta: rotarla libremente; este gesto tiene prioridad sobre el zoom.
- Botones **Girar izquierda/derecha**: rotarla según el paso elegido.
- Arrastrar el fondo: desplazar la vista sin cambiar su ángulo frontal.
- Rueda o pellizco sobre el fondo: zoom.
- Teclas `1`/`2`: seleccionar tarjeta; flechas `←`/`→`: girar; `F`: voltear.
