package basquat.estacionamento.application.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.util.List;

public class AutoCreateRequest {

    @NotBlank(message = "A placa é obrigatória")
    private String placa;

    @NotBlank(message = "O tipo é obrigatório")
    private String tipo;

    @NotNull(message = "O valor é obrigatório")
    @PositiveOrZero(message = "O valor deve ser positivo")
    private Double valor;
    private Double valorPrevisto;

    private List<PagamentoRequest> pagamentos;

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

    public AutoCreateRequest() {}

    public AutoCreateRequest(String placa, String tipo, Double valor, List<PagamentoRequest> pagamentos) {
        this.placa = placa;
        this.tipo = tipo;
        this.valor = valor;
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

    /** Valor zero só é aceito para entrada isenta. */
    @AssertTrue(message = "O valor deve ser positivo")
    public boolean isValorValido() {
        return valor == null || valor > 0 || Boolean.TRUE.equals(isento);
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
