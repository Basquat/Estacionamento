package basquat.estacionamento.integration;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.jayway.jsonpath.JsonPath;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Cor, fileira, ficha e isenção (cortesia) do veículo. */
@SpringBootTest
@ActiveProfiles("test")
class CamposPatioMockMvcTest {

    @Autowired
    WebApplicationContext ctx;
    MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(ctx).build();
    }

    private org.springframework.test.web.servlet.ResultActions criar(String json) throws Exception {
        return mvc.perform(post("/api/Automoveis/Add").contentType(MediaType.APPLICATION_JSON).content(json));
    }

    @Test
    void isentoComMotivoEntraComValorZero() throws Exception {
        criar("{\"placa\":\"ISE1A11\",\"tipo\":\"carro\",\"valor\":0,\"isento\":true,\"motivoIsencao\":\"Vizinho\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isento").value(true))
                .andExpect(jsonPath("$.motivoIsencao").value("Vizinho"))
                .andExpect(jsonPath("$.valor").value(0.0));
    }

    @Test
    void isentoSemMotivoEValorZeroSemIsencaoSaoRecusados() throws Exception {
        criar("{\"placa\":\"ISE2B22\",\"tipo\":\"carro\",\"valor\":0,\"isento\":true}").andExpect(status().isBadRequest());
        criar("{\"placa\":\"ISE3C33\",\"tipo\":\"carro\",\"valor\":0}").andExpect(status().isBadRequest());
    }

    @Test
    void corFileiraEFichaSaoGravadasELimpas() throws Exception {
        String json = criar("{\"placa\":\"COR4D44\",\"tipo\":\"carro\",\"valor\":20,\"cor\":\"Prata\",\"fileira\":\"A\",\"ficha\":12}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cor").value("Prata"))
                .andExpect(jsonPath("$.fileira").value("A"))
                .andExpect(jsonPath("$.ficha").value(12))
                .andExpect(jsonPath("$.isento").value(false))
                .andReturn().getResponse().getContentAsString();
        String id = JsonPath.read(json, "$.id");
        mvc.perform(put("/api/Automoveis/" + id).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fileira\":\"Portão\",\"ficha\":0}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fileira").value("Portão"))
                .andExpect(jsonPath("$.ficha").doesNotExist())
                .andExpect(jsonPath("$.cor").value("Prata"));
    }
}
