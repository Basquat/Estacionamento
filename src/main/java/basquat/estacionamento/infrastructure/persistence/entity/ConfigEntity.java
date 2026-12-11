package basquat.estacionamento.infrastructure.persistence.entity;

import jakarta.persistence.*;

/** Configuração compartilhada entre os aparelhos (chave -> JSON em texto). */
@Entity
@Table(name = "configuracao")
public class ConfigEntity {

    @Id
    @Column(name = "chave", nullable = false, length = 40)
    private String chave;

    @Column(name = "valor", columnDefinition = "TEXT")
    private String valor;

    public ConfigEntity() {
    }

    public ConfigEntity(String chave, String valor) {
        this.chave = chave;
        this.valor = valor;
    }

    public String getChave() {
        return chave;
    }

    public void setChave(String chave) {
        this.chave = chave;
    }

    public String getValor() {
        return valor;
    }

    public void setValor(String valor) {
        this.valor = valor;
    }
}
