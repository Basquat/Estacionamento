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

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@ActiveProfiles("test")
class ConfigMockMvcTest {

    @Autowired
    WebApplicationContext ctx;
    MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(ctx).build();
    }

    @Test
    void salvaELeChaveConhecida() throws Exception {
        mvc.perform(put("/api/Config/precos").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"valor\":\"{\\\"carro\\\":20,\\\"moto\\\":10}\"}"))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/Config"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.precos").value("{\"carro\":20,\"moto\":10}"));
    }

    @Test
    void rejeitaChaveDesconhecidaEValorAusente() throws Exception {
        mvc.perform(put("/api/Config/qualquer").contentType(MediaType.APPLICATION_JSON).content("{\"valor\":\"x\"}"))
                .andExpect(status().isNotFound());
        mvc.perform(put("/api/Config/pix").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
    }
}
