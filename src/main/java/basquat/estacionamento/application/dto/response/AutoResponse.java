package basquat.estacionamento.application.dto.response;

import java.util.List;

public class AutoResponse {

    private String id;
    private String placa;
    private String tipo;
    private Double valor;
    private Double valorPrevisto;
    private Boolean pago;
    private Long entrada;
    private Long saida; // epoch ms; null = ainda no pátio
    private List<PagamentoResponse> pagamentos;
    private String foto; // data URL base64; null = sem foto
    private String cor;            // cor do veículo (texto livre curto)
    private String fileira;        // fileira/setor onde está (nomes definidos em Ajustes)
    private Integer ficha;         // número do cartãozinho entregue ao cliente
    private Boolean isento;        // entrada sem cobrança (família, vizinho, cortesia)
    private String motivoIsencao;  // por que foi isento

    public AutoResponse() {}

    public AutoResponse(String id, String placa, String tipo, Double valor, Boolean pago, Long entrada, List<PagamentoResponse> pagamentos) {
        this.id = id;
        this.placa = placa;
        this.tipo = tipo;
        this.valor = valor;
        this.pago = pago;
        this.entrada = entrada;
        this.pagamentos = pagamentos;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getPlaca() {
        return placa;
    }

    public void setPlaca(String placa) {
        this.placa = placa;
    }

    public String getTipo() {
        return tipo;
    }

    public void setTipo(String tipo) {
        this.tipo = tipo;
    }

    public Double getValor() {
        return valor;
    }

    public void setValor(Double valor) {
        this.valor = valor;
    }

    public Boolean getPago() {
        return pago;
    }

    public void setPago(Boolean pago) {
        this.pago = pago;
    }

    public Long getEntrada() {
        return entrada;
    }

    public void setEntrada(Long entrada) {
        this.entrada = entrada;
    }

    public List<PagamentoResponse> getPagamentos() {
        return pagamentos;
    }

    public void setPagamentos(List<PagamentoResponse> pagamentos) {
        this.pagamentos = pagamentos;
    }

    public Double getValorPrevisto() {
        return valorPrevisto;
    }

    public void setValorPrevisto(Double valorPrevisto) {
        this.valorPrevisto = valorPrevisto;
    }

    public String getFoto() {
        return foto;
    }

    public void setFoto(String foto) {
        this.foto = foto;
    }

    public Long getSaida() {
        return saida;
    }

    public void setSaida(Long saida) {
        this.saida = saida;
    }

    public String getCor() {
        return cor;
    }

    public void setCor(String cor) {
        this.cor = cor;
    }

    public String getFileira() {
        return fileira;
    }

    public void setFileira(String fileira) {
        this.fileira = fileira;
    }

    public Integer getFicha() {
        return ficha;
    }

    public void setFicha(Integer ficha) {
        this.ficha = ficha;
    }

    public Boolean getIsento() {
        return isento;
    }

    public void setIsento(Boolean isento) {
        this.isento = isento;
    }

    public String getMotivoIsencao() {
        return motivoIsencao;
    }

    public void setMotivoIsencao(String motivoIsencao) {
        this.motivoIsencao = motivoIsencao;
    }
}
