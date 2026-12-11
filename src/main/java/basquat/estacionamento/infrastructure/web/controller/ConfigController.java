package basquat.estacionamento.infrastructure.web.controller;

import basquat.estacionamento.application.port.out.NotificadorPort;
import basquat.estacionamento.infrastructure.persistence.entity.ConfigEntity;
import basquat.estacionamento.infrastructure.persistence.repository.ConfigJPARepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

/**
 * Configurações compartilhadas (preço do dia, dados do Pix, QR Codes).
 * Só aceita as chaves conhecidas; o valor é um JSON em texto, interpretado pela tela.
 */
@RestController
@RequestMapping({"/Config", "/api/Config"})
@CrossOrigin(origins = "*")
public class ConfigController {

    static final Set<String> CHAVES = Set.of("precos", "pix", "qrcodes", "isentos", "patio", "geral");

    public record ConfigRequest(@NotNull @Size(max = 8_000_000) String valor) {
    }

    private final ConfigJPARepository repo;
    private final NotificadorPort notificador;

    public ConfigController(ConfigJPARepository repo, NotificadorPort notificador) {
        this.repo = repo;
        this.notificador = notificador;
    }

    @GetMapping
    public Map<String, String> listar() {
        Map<String, String> out = new LinkedHashMap<>();
        repo.findAll().forEach(c -> out.put(c.getChave(), c.getValor()));
        return out;
    }

    @PutMapping("/{chave}")
    public ResponseEntity<Void> salvar(@PathVariable String chave, @Valid @RequestBody ConfigRequest body) {
        if (!CHAVES.contains(chave)) {
            return ResponseEntity.notFound().build();
        }
        repo.save(new ConfigEntity(chave, body.valor()));
        notificador.notificar();
        return ResponseEntity.noContent().build();
    }
}
