package basquat.estacionamento.application.dto.request;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.util.List;

public class AutoUpdateRequest {

    private String placa;
    private String tipo;
    private Double valor;
    private Double valorPrevisto;
    private Boolean pago;
    private Long saida; // null = não mexe; 0 = volta ao pátio
    private List<PagamentoRequest> pagamentos;
    private String foto; // data URL base64; null = sem foto
    // null = não mexe; "" (texto) ou 0 (ficha) = limpa
    @Size(max = 30, message = "Cor muito longa")
    private String cor;
    @Size(max = 40, message = "Nome de fileira muito longo")
    private String fileira;
    @Min(value = 0, message = "Ficha inválida")
    @Max(value = 99999, message = "Ficha inválida")
    private Integer ficha;
    private Boolean isento;
    @Size(max = 200, message = "Motivo muito longo")
    private String motivoIsencao;

    public AutoUpdateRequest() {}

    public AutoUpdateRequest(String placa, String tipo, Double valor, Boolean pago, List<PagamentoRequest> pagamentos) {
        this.placa = placa;
        this.tipo = tipo;
        this.valor = valor;
        this.pago = pago;
        this.pagamentos = pagamentos;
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

    public List<PagamentoRequest> getPagamentos() {
        return pagamentos;
    }

    public void setPagamentos(List<PagamentoRequest> pagamentos) {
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

    /** Isento exige motivo registrado (para ninguém achar que foi erro de caixa). */
    @AssertTrue(message = "Informe o motivo da isenção")
    public boolean isMotivoIsencaoValido() {
        return !Boolean.TRUE.equals(isento) || (motivoIsencao != null && !motivoIsencao.isBlank());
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
