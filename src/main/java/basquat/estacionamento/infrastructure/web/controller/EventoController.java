package basquat.estacionamento.infrastructure.web.controller;

import basquat.estacionamento.infrastructure.event.EventoService;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * Controller REST para eventos SSE.
 * Fica em infrastructure.web.controller.
 */
@RestController
@CrossOrigin(origins = "*")
public class EventoController {

    private final EventoService eventoService;

    public EventoController(EventoService eventoService) {
        this.eventoService = eventoService;
    }

    @GetMapping(value = {"/eventos", "/api/eventos"}, produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public ResponseEntity<SseEmitter> stream() {
        // Sem cache/transformação e sem buffer em proxy (Render/nginx): cada evento
        // chega ao outro aparelho na hora, não em lotes.
        return ResponseEntity.ok()
                .header("Cache-Control", "no-cache, no-transform")
                .header("X-Accel-Buffering", "no")
                .body(eventoService.createEmitter());
    }
}