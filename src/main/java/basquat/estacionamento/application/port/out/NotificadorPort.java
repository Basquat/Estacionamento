package basquat.estacionamento.application.port.out;

/** Porta de saída - avisa os clientes conectados que os dados mudaram. */
public interface NotificadorPort {

    /** Aviso genérico: o cliente recarrega a lista. */
    void notificar();

    /**
     * Aviso com o próprio dado alterado: o cliente aplica direto, sem recarregar
     * a lista inteira (sincronização instantânea entre aparelhos).
     */
    default void notificar(String tipo, String acao, Object dados) {
        notificar();
    }
}
